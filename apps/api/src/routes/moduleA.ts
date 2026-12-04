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
  ensurePresetAssetGroups,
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
import { fetchQuoteMultiSource, resetCafeFBoardCache } from "../quotes.js";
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

/** Giữ export cũ cho test. */
export { resetCafeFBoardCache };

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

  // 3. GET /api/asset-groups?userId=  (chỉ ĐỌC — không tự tạo nhóm; xem 3a)
  app.get("/api/asset-groups", async (req, reply) => {
    const q = parseQuery(ListGroupsQuerySchema, req);
    if (!q.ok) return error400(reply, q.error);
    const owner = resolveUser(req, q.value.userId);
    if (!owner.ok) return reply.code(owner.status).send({ error: owner.error });
    return listAssetGroups(db, owner.userId);
  });

  // 3a. POST /api/asset-groups/ensure — si-assets-1 (D1): tạo IDEMPOTENT bộ nhóm định sẵn
  // cho CHÍNH user của token (không nhận groupId, không đụng nhóm của người khác).
  // Trả về danh sách nhóm đã sắp thứ tự (định sẵn trước, "Nhóm cũ" cuối).
  app.post("/api/asset-groups/ensure", async (req, reply) => {
    const owner = resolveUser(req, (req.body as { userId?: unknown } | null)?.userId);
    if (!owner.ok) return reply.code(owner.status).send({ error: owner.error });
    return ensurePresetAssetGroups(db, owner.userId);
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

  // 4b. POST /api/asset-items/quick — tạo item + giao dịch mua trong 1 bước.
  // si-assets-1 (D1): groupId TUỲ CHỌN — không gửi thì server tự đặt item vào nhóm
  // định sẵn của loại tài sản (đảm bảo nhóm tồn tại). Gửi groupId thì giữ hành vi cũ.
  app.post("/api/asset-items/quick", async (req, reply) => {
    const b = parseBody(
      z.object({
        groupId: z.number().int().positive().optional(),
        // userId chỉ dùng khi không có token (AUTH_DISABLED) VÀ không gửi groupId.
        userId: z.string().uuid().optional(),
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
    const cls = await getAssetClassByCode(db, b.value.assetClassCode);
    if (!cls) return error400(reply, `asset class code '${b.value.assetClassCode}' không tồn tại`);
    let groupId = b.value.groupId;
    if (groupId === undefined) {
      const owner = resolveUser(req, b.value.userId);
      if (!owner.ok) return reply.code(owner.status).send({ error: owner.error });
      const groups = await ensurePresetAssetGroups(db, owner.userId);
      const preset = groups.find((g) => g.classCode === b.value.assetClassCode);
      if (!preset) return error400(reply, `chưa có nhóm định sẵn cho loại '${b.value.assetClassCode}'`);
      groupId = preset.id;
    } else if (!(await canAccessGroup(db, req, groupId))) {
      return reply.code(404).send({ error: "nhóm tài sản không tồn tại" });
    }
    // Tạo item
    const item = await createAssetItem(db, {
      classId: cls.id,
      groupId,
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
