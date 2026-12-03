import {
  CreateAssetGroupSchema,
  CreateAssetItemSchema,
  CreatePriceSnapshotSchema,
  CreateTransactionSchema,
  UpdateAssetItemSchema,
} from "@smart-invest/shared";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import {
  createAssetGroup,
  createAssetItem,
  createTransaction,
  deleteAssetGroup,
  deleteAssetItem,
  deleteTransaction,
  getAssetClassByCode,
  getAssetItem,
  insertPriceSnapshot,
  listAssetClasses,
  listAssetGroups,
  listAssetItemsByGroup,
  listAssetItemsByUser,
  listPriceSnapshots,
  listTransactions,
  updateAssetItem,
  updateTransaction,
  type Db,
} from "../db/repo.js";
import { canAccessGroup, canAccessItem, canAccessTransaction, resolveUser } from "../ownership.js";

function error400(reply: FastifyReply, message: string) {
  return reply.code(400).send({ error: message });
}

// parse helper: trả { ok, data } hoặc { ok: false } — tránh ném trong handler,
// vì Fastify mặc định bọc ZodError thành 500.
function parse<T>(schema: z.ZodType<T>, data: unknown):
  | { ok: true; value: T }
  | { ok: false; error: string } {
  const r = schema.safeParse(data);
  return r.success ? { ok: true, value: r.data } : { ok: false, error: r.error.message };
}

const parseQuery = <T,>(schema: z.ZodType<T>, req: FastifyRequest) =>
  parse(schema, req.query);

const parseBody = <T,>(schema: z.ZodType<T>, req: FastifyRequest) =>
  parse(schema, req.body);

const IdParamsSchema = z.object({ id: z.coerce.number().int().positive() });
const ItemIdParamsSchema = z.object({ id: z.coerce.number().int().positive() });
const ListGroupsQuerySchema = z.object({ userId: z.string().uuid().optional() });
// Hỗ trợ ?userId (bắt buộc uuid) hoặc ?groupId (số dương). Hai query song song;
// người gọi phải truyền ít nhất một, ưu tiên userId nếu cả hai cùng có.
const ListItemsQuerySchema = z
  .object({
    userId: z.string().uuid().optional(),
    groupId: z.coerce.number().int().positive().optional(),
  })
  .refine((q) => q.userId !== undefined || q.groupId !== undefined, {
    message: "phải có userId hoặc groupId",
  });
const ListSnapshotsQuerySchema = z.object({ symbol: z.string().min(1) });

// Fetch giá hiện tại từ FireAnt API (lấy phiên gần nhất)
// Token đọc từ process.env.FIREANT_TOKEN — KHÔNG hardcode.
async function fetchFireAntQuote(symbol: string): Promise<{ price: string; source: string } | null> {
  const token = process.env.FIREANT_TOKEN;
  if (!token) {
    throw new Error("FIREANT_TOKEN chưa set — cần token để lấy giá thật");
  }
  // restv2.fireant.vn/symbols/{SYMBOL}/historical-quotes?limit=1
  // → mảng JSON, phần tử cuối = phiên gần nhất, field priceClose
  const url = `https://restv2.fireant.vn/symbols/${encodeURIComponent(symbol)}/historical-quotes?limit=1`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`FireAnt API lỗi: HTTP ${res.status}`);
  }
  const rows = (await res.json()) as Array<{ priceClose: string }>;
  if (!Array.isArray(rows) || rows.length === 0) return null;
  return { price: rows[rows.length - 1].priceClose, source: "fireant" };
}

// Fallback: Fetch giá hiện tại từ CafeF bangGia JSON (không cần auth)
// API: https://banggia.cafef.vn/stockhandler.ashx?center={1|2}&index=false
//   center=1 = HOSE, center=2 = HNX, field "a" = ticker, field "l" = giá khớp (đơn vị: nghìn VND)
//   → nhân 1000 để ra giá VND nguyên (khớp price_snapshot.price vẫn lưu VND nguyên)
//
// B2-N12: load TOÀN BỘ board (HOSE 400 + HNX ~307 ticker) 1 lần rồi tra cứu
// in-memory, cache TTL 60s — nhiều user liên tiếp vẫn chỉ ≤2 request/phút tới
// CafeF, và mọi ticker VN (kể cả ticker lạ) đều quote được.

const CAFE_F_BOARD_TTL_MS = 60_000;

let cafeFBoard: { rows: Array<{ a?: string; l?: number }>; fetchedAt: number } | null = null;

async function fetchCafeFBoard(): Promise<Array<{ a?: string; l?: number }>> {
  if (cafeFBoard && Date.now() - cafeFBoard.fetchedAt < CAFE_F_BOARD_TTL_MS) {
    return cafeFBoard.rows;
  }
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rows: Array<{ a?: string; l?: number }> = [];
  for (const center of ["1", "2"]) {
    try {
      const url = `https://banggia.cafef.vn/stockhandler.ashx?center=${center}&index=false&curTime=${dateStr}`;
      const res = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36",
          "Accept": "application/json, text/plain, */*",
        },
      });
      if (!res.ok) continue;
      const arr = (await res.json()) as Array<{ a?: string; l?: number }>;
      if (Array.isArray(arr)) rows.push(...arr);
    } catch {
      // thử center kế tiếp
    }
  }
  // Chỉ cache khi lấy được ít nhất 1 center — tránh cache rỗng 60s khi CafeF lỗi nhất thời.
  if (rows.length > 0) {
    cafeFBoard = { rows, fetchedAt: Date.now() };
  }
  return rows;
}

async function fetchVietStockQuote(symbol: string): Promise<{ price: string; source: string } | null> {
  const sym = symbol.toUpperCase();
  const rows = await fetchCafeFBoard();
  const row = rows.find((d) => d?.a === sym);
  if (row && typeof row.l === "number" && row.l > 0) {
    // "l" = nghìn VND → VND nguyên (vd 12.9 -> 12,900)
    return { price: String(Math.round(row.l * 1000)), source: "cafef" };
  }
  return null;
}

/** Test helper: xóa cache board CafeF (vitest cần cache sạch giữa các test). */
export function resetCafeFBoardCache(): void {
  cafeFBoard = null;
}

// CoinGecko free API (không key): ticker crypto → CoinGecko id.
// Giữ map nhỏ 5-10 coin phổ biến; mã lạ → null (route trả 404).
const COINGECKO_IDS: Record<string, string> = {
  BTC: "bitcoin",
  ETH: "ethereum",
  USDT: "tether",
  BNB: "binancecoin",
  SOL: "solana",
  XRP: "ripple",
  ADA: "cardano",
  DOGE: "dogecoin",
};

// Giá crypto theo USD (item crypto có qty theo coin, price theo USD theo
// CLASS_DEFAULTS — KHÔNG tự quy VND). Endpoint free:
// GET /api/v3/simple/price?ids={id}&vs_currencies=usd
async function fetchCoinGeckoQuote(symbol: string): Promise<{ price: string; source: string } | null> {
  const id = COINGECKO_IDS[symbol.toUpperCase()];
  if (!id) return null;
  const url = `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(id)}&vs_currencies=usd`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0",
      "Accept": "application/json",
    },
  });
  if (!res.ok) return null;
  const body = (await res.json()) as Record<string, { usd?: number }>;
  const usd = body[id]?.usd;
  if (typeof usd !== "number" || usd <= 0) return null;
  return { price: String(usd), source: "coingecko" };
}

// Cố gắng lấy giá từ nhiều nguồn: FireAnt (nếu có token) → CafeF → CoinGecko
async function fetchQuoteMultiSource(symbol: string): Promise<{ price: string; source: string } | null> {
  // Thử FireAnt trước nếu có token
  if (process.env.FIREANT_TOKEN) {
    try {
      return await fetchFireAntQuote(symbol);
    } catch (e) {
      console.warn(`FireAnt failed for ${symbol}:`, e instanceof Error ? e.message : e);
    }
  }
  // Fallback 1: CafeF (cổ phiếu VN — sẽ miss với crypto)
  const cafef = await fetchVietStockQuote(symbol);
  if (cafef) return cafef;
  // Fallback 2: CoinGecko (crypto free, không key)
  return fetchCoinGeckoQuote(symbol);
}

export function registerModuleARoutes(app: FastifyInstance, db: Db): void {
  // 1. GET /api/asset-classes
  app.get("/api/asset-classes", async () => listAssetClasses(db));

  // 2. POST /api/asset-groups { userId, name }
  app.post("/api/asset-groups", async (req, reply) => {
    // si-P0-idor: chủ nhóm = user của token (userId body khác token → 403)
    const owner = resolveUser(req, (req.body as { userId?: unknown } | null)?.userId);
    if (!owner.ok) return reply.code(owner.status).send({ error: owner.error });
    const b = parseBody(CreateAssetGroupSchema, req);
    if (!b.ok) return error400(reply, b.error);
    return reply.code(201).send(await createAssetGroup(db, { ...b.value, userId: owner.userId }));
  });

  // 3. GET /api/asset-groups?userId=
  app.get("/api/asset-groups", async (req, reply) => {
    const q = parseQuery(ListGroupsQuerySchema, req);
    if (!q.ok) return error400(reply, q.error);
    const owner = resolveUser(req, q.value.userId);
    if (!owner.ok) return reply.code(owner.status).send({ error: owner.error });
    return listAssetGroups(db, owner.userId);
  });

  // 3b. DELETE /api/asset-groups/:id (cascade xóa items + transactions theo FK)
  app.delete("/api/asset-groups/:id", async (req, reply) => {
    const p = parse(IdParamsSchema, req.params);
    if (!p.ok) return error400(reply, p.error);
    if (!(await canAccessGroup(db, req, p.value.id))) {
      return reply.code(404).send({ error: "nhóm tài sản không tồn tại" });
    }
    const removed = await deleteAssetGroup(db, p.value.id);
    if (!removed) return reply.code(404).send({ error: "nhóm tài sản không tồn tại" });
    return reply.code(204).send();
  });

  // 4. POST /api/asset-items { groupId, assetClassCode, name, ... }
  app.post("/api/asset-items", async (req, reply) => {
    const b = parseBody(CreateAssetItemSchema, req);
    if (!b.ok) return error400(reply, b.error);
    if (!(await canAccessGroup(db, req, b.value.groupId))) {
      return reply.code(404).send({ error: "nhóm tài sản không tồn tại" });
    }
    const cls = await getAssetClassByCode(db, b.value.assetClassCode);
    if (!cls) return error400(reply, `asset class code '${b.value.assetClassCode}' không tồn tại`);
    const item = await createAssetItem(db, {
      classId: cls.id,
      groupId: b.value.groupId,
      name: b.value.name,
      currency: b.value.currency,
      unit: b.value.unit,
      valuationMode: b.value.valuationMode,
      meta: b.value.meta,
    });
    return reply.code(201).send(item);
  });

  // 4b. POST /api/asset-items/quick — tạo item + giao dịch mua trong 1 bước
  app.post("/api/asset-items/quick", async (req, reply) => {
    const b = parseBody(
      z.object({
        groupId: z.number().int().positive(),
        assetClassCode: z.string().min(1).max(40),
        name: z.string().min(1).max(200),
        currency: z.string().min(1).max(8).optional(),
        unit: z.string().max(50).optional(),
        valuationMode: z.enum(["auto", "manual", "cashflow"]).optional(),
        meta: z.record(z.string(), z.unknown()).optional(),
        qty: z.string().optional(),
        price: z.string().optional(),
        date: z.string().optional(),
      }),
      req,
    );
    if (!b.ok) return error400(reply, b.error);
    if (!(await canAccessGroup(db, req, b.value.groupId))) {
      return reply.code(404).send({ error: "nhóm tài sản không tồn tại" });
    }
    const cls = await getAssetClassByCode(db, b.value.assetClassCode);
    if (!cls) return error400(reply, `asset class code '${b.value.assetClassCode}' không tồn tại`);
    // Tạo item
    const item = await createAssetItem(db, {
      classId: cls.id,
      groupId: b.value.groupId,
      name: b.value.name,
      currency: b.value.currency,
      unit: b.value.unit,
      valuationMode: b.value.valuationMode,
      meta: b.value.meta,
    });
    // Nếu có qty+price → tạo giao dịch mua (escrow cho cashflow, buy cho phần còn lại)
    if (b.value.qty || b.value.price) {
      await createTransaction(db, {
        itemId: item.id,
        type: b.value.valuationMode === "cashflow" ? "escrow" : "buy",
        qty: b.value.qty,
        price: b.value.price,
        date: b.value.date ? new Date(b.value.date) : new Date(),
      });
    }
    return reply.code(201).send(item);
  });

  // 5. GET /api/asset-items?userId=|?groupId= (song song)
  app.get("/api/asset-items", async (req, reply) => {
    const q = parseQuery(ListItemsQuerySchema, req);
    if (!q.ok) return error400(reply, q.error);
    if (q.value.userId !== undefined) {
      const owner = resolveUser(req, q.value.userId);
      if (!owner.ok) return reply.code(owner.status).send({ error: owner.error });
      return listAssetItemsByUser(db, owner.userId);
    }
    // groupId bắt buộc ở đây vì refine đã đảm bảo có userId HOẶC groupId.
    if (!(await canAccessGroup(db, req, q.value.groupId as number))) {
      return reply.code(404).send({ error: "nhóm tài sản không tồn tại" });
    }
    return listAssetItemsByGroup(db, q.value.groupId as number);
  });

  // 6. GET /api/asset-items/:id
  app.get("/api/asset-items/:id", async (req, reply) => {
    const p = parse(IdParamsSchema, req.params);
    if (!p.ok) return error400(reply, p.error);
    if (!(await canAccessItem(db, req, p.value.id))) {
      return reply.code(404).send({ error: "asset item không tồn tại" });
    }
    const item = await getAssetItem(db, p.value.id);
    if (!item) return reply.code(404).send({ error: "asset item không tồn tại" });
    return item;
  });

  // 7. PATCH /api/asset-items/:id { name?, currency?, valuationMode?, meta? }
  app.patch("/api/asset-items/:id", async (req, reply) => {
    const p = parse(IdParamsSchema, req.params);
    if (!p.ok) return error400(reply, p.error);
    const b = parseBody(UpdateAssetItemSchema, req);
    if (!b.ok) return error400(reply, b.error);
    if (!(await canAccessItem(db, req, p.value.id))) {
      return reply.code(404).send({ error: "asset item không tồn tại" });
    }
    const updated = await updateAssetItem(db, p.value.id, b.value);
    if (!updated) return reply.code(404).send({ error: "asset item không tồn tại" });
    return updated;
  });

  // 8. DELETE /api/asset-items/:id
  app.delete("/api/asset-items/:id", async (req, reply) => {
    const p = parse(IdParamsSchema, req.params);
    if (!p.ok) return error400(reply, p.error);
    if (!(await canAccessItem(db, req, p.value.id))) {
      return reply.code(404).send({ error: "asset item không tồn tại" });
    }
    const removed = await deleteAssetItem(db, p.value.id);
    if (!removed) return reply.code(404).send({ error: "asset item không tồn tại" });
    return reply.code(204).send();
  });

  // 9. POST /api/asset-items/:id/transactions { type, ... }
  app.post("/api/asset-items/:id/transactions", async (req, reply) => {
    const p = parse(ItemIdParamsSchema, req.params);
    if (!p.ok) return error400(reply, p.error);
    const existing = await getAssetItem(db, p.value.id);
    if (!existing || !(await canAccessItem(db, req, p.value.id))) {
      return reply.code(404).send({ error: "asset item không tồn tại" });
    }
    const b = parseBody(CreateTransactionSchema, req);
    if (!b.ok) return error400(reply, b.error);
    const tx = await createTransaction(db, {
      itemId: p.value.id,
      type: b.value.type,
      qty: b.value.qty,
      price: b.value.price,
      fee: b.value.fee,
      date: b.value.date ? new Date(b.value.date) : new Date(),
      note: b.value.note,
    });
    return reply.code(201).send(tx);
  });

  // 10. GET /api/asset-items/:id/transactions
  app.get("/api/asset-items/:id/transactions", async (req, reply) => {
    const p = parse(ItemIdParamsSchema, req.params);
    if (!p.ok) return error400(reply, p.error);
    const existing = await getAssetItem(db, p.value.id);
    if (!existing || !(await canAccessItem(db, req, p.value.id))) {
      return reply.code(404).send({ error: "asset item không tồn tại" });
    }
    return listTransactions(db, p.value.id);
  });

  // 10b. PATCH /api/transactions/:id { type?, qty?, price?, note? }
  app.patch("/api/transactions/:id", async (req, reply) => {
    const p = parse(IdParamsSchema, req.params);
    if (!p.ok) return error400(reply, p.error);
    const b = parseBody(
      z.object({
        type: z.string().optional(),
        qty: z.string().optional(),
        price: z.string().optional(),
        date: z.string().optional(),
        note: z.string().nullable().optional(),
      }),
      req,
    );
    if (!b.ok) return error400(reply, b.error);
    if (!(await canAccessTransaction(db, req, p.value.id))) {
      return reply.code(404).send({ error: "giao dịch không tồn tại" });
    }
    const { date: dateStr, ...rest } = b.value;
    const patch = { ...rest, date: dateStr ? new Date(dateStr) : undefined };
    const updated = await updateTransaction(db, p.value.id, patch);
    if (!updated) return reply.code(404).send({ error: "giao dịch không tồn tại" });
    return updated;
  });

  // 10c. DELETE /api/transactions/:id
  app.delete("/api/transactions/:id", async (req, reply) => {
    const p = parse(IdParamsSchema, req.params);
    if (!p.ok) return error400(reply, p.error);
    if (!(await canAccessTransaction(db, req, p.value.id))) {
      return reply.code(404).send({ error: "giao dịch không tồn tại" });
    }
    const removed = await deleteTransaction(db, p.value.id);
    if (!removed) return reply.code(404).send({ error: "giao dịch không tồn tại" });
    return reply.code(204).send();
  });

  // 11. POST /api/price-snapshots { symbol, price, source, capturedAt }
  app.post("/api/price-snapshots", async (req, reply) => {
    const b = parseBody(CreatePriceSnapshotSchema, req);
    if (!b.ok) return error400(reply, b.error);
    const snap = await insertPriceSnapshot(db, {
      symbol: b.value.symbol,
      ts: new Date(b.value.capturedAt),
      price: b.value.price,
      source: b.value.source,
    });
    return reply.code(201).send(snap);
  });

  // 12. GET /api/price-snapshots?symbol=
  app.get("/api/price-snapshots", async (req, reply) => {
    const q = parseQuery(ListSnapshotsQuerySchema, req);
    if (!q.ok) return error400(reply, q.error);
    return listPriceSnapshots(db, q.value.symbol);
  });

  // 13. GET /api/quote/:symbol — lấy giá hiện tại từ FireAnt + lưu snapshot
  app.get("/api/quote/:symbol", async (req, reply) => {
    const p = parse(z.object({ symbol: z.string().min(1).max(40) }), req.params);
    if (!p.ok) return error400(reply, p.error);
    try {
      const quote = await fetchQuoteMultiSource(p.value.symbol);
      if (!quote) {
        return reply.code(404).send({ error: `không tìm thấy mã '${p.value.symbol}' — thử kiểm tra lại mã` });
      }
      // Lưu price_snapshot để lần sau render không cần gọi API lại
      const snap = await insertPriceSnapshot(db, {
        symbol: p.value.symbol.toUpperCase(),
        ts: new Date(),
        price: quote.price,
        source: quote.source,
      });
      return { symbol: p.value.symbol.toUpperCase(), price: quote.price, source: quote.source, snapshot: snap };
    } catch (err) {
      return reply.code(502).send({
        error: err instanceof Error ? err.message : "lỗi khi lấy giá",
      });
    }
  });
}
