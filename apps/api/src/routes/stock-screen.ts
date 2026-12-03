/**
 * K3 — GET /api/stock-screen: lọc VN30 theo hồ sơ nhà đầu tư (D2-lite).
 *
 * Đọc dữ liệu đã lấy sẵn (scripts/fetch-vn30-universe.ts → research/data/vn30_universe.csv,
 * vn30_stocks.csv; chỉ số research/data/vn30.csv), so với ngưỡng hồ sơ đã lưu; lưu ý trùng ngành
 * theo các khoản có mã của chính user (định giá thị trường). Scope = user trong token.
 * KHÔNG xếp hạng, KHÔNG tín hiệu mua/bán, KHÔNG giá mục tiêu.
 */
import type { FastifyInstance } from "fastify";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  INVESTOR_PROFILE_BANDS,
  findResearchDataDir,
  fitProfileFromJ1,
  headlinesForSymbol,
  measureStock,
  parseFundamentalsCsv,
  parseIndexCsv,
  parseStocksCsv,
  parseUniverseCsv,
  scoreProfile,
  screenStocks,
  type InvestorBandId,
  type StockBar,
  type UniverseRow,
} from "@smart-invest/backtest";
import { WatchlistUpsertSchema, type StockDetailResponse, type StockScreenResponse, type WatchlistResponse } from "@smart-invest/shared";
import { and, eq } from "drizzle-orm";
import { watchlistItem } from "../db/schema.js";
import { authUserIdOf } from "../ownership.js";
import { getInvestorProfile, type Db } from "../db/repo.js";
import { computeMarketValuation } from "./portfolio-summary.js";

/** Dữ liệu giá cũ hơn số ngày này → gắn cờ stale (vẫn trả kết quả) */
export const STOCK_DATA_STALE_DAYS = 7;
export const STOCK_SCREEN_FILES = ["vn30_universe.csv", "vn30_stocks.csv", "vn30.csv"] as const;

interface StockData {
  universe: UniverseRow[];
  prices: Map<string, StockBar[]>;
  index: Map<string, number>;
  listSource: string | null;
  fetchedAt: string | null;
  lastDate: string | null;
}

export interface StockScreenDeps {
  dataDir?: string;
  now?: () => Date;
}

const cache = new Map<string, { key: string; data: StockData }>();

async function loadStockData(dir: string): Promise<StockData | null> {
  const paths = STOCK_SCREEN_FILES.map((f) => join(dir, f));
  let key: string;
  try {
    key = (await Promise.all(paths.map((p) => stat(p)))).map((s) => s.mtimeMs).join("|");
  } catch {
    return null;
  }
  const hit = cache.get(dir);
  if (hit && hit.key === key) return hit.data;
  const [u, s, i] = await Promise.all(paths.map((p) => readFile(p, "utf-8")));
  const uni = parseUniverseCsv(u!);
  const prices = parseStocksCsv(s!);
  let lastDate: string | null = null;
  for (const bars of prices.values()) {
    const d = bars[bars.length - 1]?.date;
    if (d && (!lastDate || d > lastDate)) lastDate = d;
  }
  const data: StockData = { universe: uni.universe, prices, index: parseIndexCsv(i!), listSource: uni.listSource, fetchedAt: uni.fetchedAt, lastDate };
  cache.set(dir, { key, data });
  return data;
}

export const STOCK_DETAIL_DISCLAIMER =
  "Dữ kiện có nguồn và ngày; phần diễn giải chỉ so đặc tính quá khứ với hồ sơ của bạn. Không giá mục tiêu, không phải tư vấn đầu tư.";

async function readOptional(path: string): Promise<string | null> {
  try {
    return await readFile(path, "utf-8");
  } catch {
    return null;
  }
}

export const WATCHLIST_MAX = 30;
/** Tin có nhắc mã trong số ngày gần nhất này → vào sự kiện */
export const WATCH_NEWS_DAYS = 3;
export const WATCHLIST_DISCLAIMER =
  "Sự kiện chỉ là dữ kiện có nguồn (biến động giá, tin có nhắc mã) — không phải tín hiệu mua/bán. Nhật ký luận điểm do bạn tự ghi.";

export function registerStockScreenRoutes(app: FastifyInstance, db: Db, deps: StockScreenDeps = {}): void {
  const now = deps.now ?? (() => new Date());

  /** K2 — "Mã này trong tài sản của TÔI" */
  app.get<{ Params: { symbol: string } }>("/api/stock/:symbol", async (request, reply) => {
    const userId = authUserIdOf(request);
    if (!userId) return reply.status(401).send({ error: "Cần đăng nhập (Bearer token)" });
    const symbol = String(request.params.symbol ?? "").toUpperCase();
    if (!/^[A-Z0-9]{2,10}$/.test(symbol)) return reply.status(400).send({ error: "Mã không hợp lệ" });
    const dir = deps.dataDir ?? (await findResearchDataDir(fileURLToPath(import.meta.url)));
    const data = await loadStockData(dir);
    if (!data) return reply.status(503).send({ error: "Chưa có dữ liệu mã VN30", hint: "Chạy: FIREANT_TOKEN=… npx tsx scripts/fetch-vn30-universe.ts" });
    const u = data.universe.find((x) => x.symbol === symbol);
    if (!u) return reply.status(404).send({ error: `${symbol} không thuộc danh sách VN30 hiện có` });
    const bars = data.prices.get(symbol) ?? [];
    const last = bars[bars.length - 1];
    const lastYear = bars.slice(-252);
    // Đỉnh/đáy 52 tuần theo giá ĐÃ điều chỉnh (phiên mới nhất adj = giá thô) — giá thô lệch qua đợt chia cổ phiếu
    const closes = lastYear.map((b) => b.adjClose);
    const m = measureStock(bars, data.index);
    const yearAgo = bars.length > 252 ? bars[bars.length - 253]! : null;
    const fundCsv = await readOptional(join(dir, "vn30_fundamentals.csv"));
    const f = fundCsv ? (parseFundamentalsCsv(fundCsv).get(symbol) ?? null) : null;
    const newsCsv = await readOptional(join(dir, "sentiment_headlines.csv"));

    // vị thế của user
    const mv = await computeMarketValuation(db, userId, deps.dataDir);
    let qty = 0;
    let valueVND = 0;
    const vn30Syms = new Set(data.universe.map((x) => x.symbol));
    const sectorOf = new Map(data.universe.map((x) => [x.symbol, x.sector]));
    let vn30Total = 0;
    let sectorTotal = 0;
    for (const it of mv.items) {
      if (!it.symbol || it.valueVND === null || it.valueVND <= 0) continue;
      if (it.symbol === symbol) {
        qty += it.qtyHeld;
        valueVND += it.valueVND;
      }
      if (vn30Syms.has(it.symbol)) {
        vn30Total += it.valueVND;
        if (sectorOf.get(it.symbol) === u.sector) sectorTotal += it.valueVND;
      }
    }
    const total = mv.totalVND;

    // so với hồ sơ (nếu có)
    let profileFit: StockDetailResponse["profileFit"] = null;
    const row = await getInvestorProfile(db, userId);
    const band = row ? INVESTOR_PROFILE_BANDS.find((b) => b.id === row.bandId) : undefined;
    if (row && band) {
      const profile = { ...fitProfileFromJ1(scoreProfile(row.answers, row.bandId as InvestorBandId)), constraints: [...row.constraints] };
      const one = screenStocks({ profile, universe: [u], prices: data.prices, index: data.index }).items[0]!;
      profileFit = { band: { id: band.id, label: band.label }, label: one.label, labelText: one.labelText, checks: one.checks };
    }

    const pct = (x: number) => (x * 100).toFixed(1).replace(".", ",") + "%";
    const interpretation: string[] = [];
    if (m.volAnn !== null && m.maxDrawdown !== null)
      interpretation.push(`Trong ${m.sessions} phiên gần nhất, giá đã điều chỉnh của ${symbol} biến động ${pct(m.volAnn)}/năm và có lúc giảm ${pct(m.maxDrawdown)} từ đỉnh.`);
    if (m.beta !== null)
      interpretation.push(`Beta ${m.beta.toFixed(2).replace(".", ",")}: khi VN30 thay đổi 1%, ${symbol} trong quá khứ thay đổi trung bình khoảng ${m.beta.toFixed(2).replace(".", ",")}%.`);
    if (valueVND > 0 && total > 0) interpretation.push(`${symbol} chiếm ${pct(valueVND / total)} tổng tài sản đã quy đổi của bạn.`);
    if (sectorTotal > 0 && vn30Total > 0)
      interpretation.push(`Ngành ${u.sector} chiếm ${pct(sectorTotal / vn30Total)} phần cổ phiếu VN30 bạn đang có.`);

    const body: StockDetailResponse = {
      symbol,
      sector: u.sector,
      exchange: u.exchange,
      facts: {
        price: {
          last: last ? (last.close ?? last.adjClose) : null,
          date: last?.date ?? null,
          high52w: closes.length ? Math.max(...closes) : null,
          low52w: closes.length ? Math.min(...closes) : null,
          change1y: yearAgo && last ? last.adjClose / yearAgo.adjClose - 1 : null,
          source: "FireAnt (giá đóng cửa; đỉnh/đáy 52 tuần và thay đổi 1 năm theo giá đã điều chỉnh cổ tức/chia tách)",
        },
        fundamentals: f
          ? {
              asOf: f.asOf,
              pe: f.pe,
              eps: f.eps,
              marketCap: f.marketCap,
              dividendYield: f.dividendYield,
              foreignOwnership: f.foreignOwnership,
              salesTtm: f.salesTtm,
              netProfitTtm: f.netProfitTtm,
              source: "FireAnt /fundamental",
            }
          : null,
        measure: m,
      },
      position: {
        held: valueVND > 0,
        qty,
        valueVND,
        shareOfTotal: total > 0 ? valueVND / total : null,
        shareOfVn30Holdings: vn30Total > 0 ? valueVND / vn30Total : null,
        sectorShareOfVn30Holdings: vn30Total > 0 ? sectorTotal / vn30Total : null,
        note: "Tính trên khoản có mã trong tài sản của bạn (giá thị trường gần nhất). Chưa tính phần nắm gián tiếp qua quỹ/ETF chỉ số.",
      },
      profileFit,
      sectorPeers: data.universe.filter((x) => x.sector === u.sector && x.symbol !== symbol).map((x) => x.symbol).sort(),
      news: newsCsv ? headlinesForSymbol(newsCsv, symbol) : [],
      interpretation,
      disclaimer: STOCK_DETAIL_DISCLAIMER,
    };
    return body;
  });

  // ── K4: danh sách theo dõi ───────────────────────────────
  app.get("/api/watchlist", async (request, reply) => {
    const userId = authUserIdOf(request);
    if (!userId) return reply.status(401).send({ error: "Cần đăng nhập (Bearer token)" });
    const rows = await db.select().from(watchlistItem).where(eq(watchlistItem.userId, userId)).orderBy(watchlistItem.symbol);
    const dir = deps.dataDir ?? (await findResearchDataDir(fileURLToPath(import.meta.url)));
    const data = await loadStockData(dir);
    const newsCsv = await readOptional(join(dir, "sentiment_headlines.csv"));
    const today = now();
    const cutoff = new Date(today.getTime() - WATCH_NEWS_DAYS * 86_400_000).toISOString().slice(0, 10);
    const events: WatchlistResponse["events"] = [];
    const items: WatchlistResponse["items"] = rows.map((r) => {
      const bars = data?.prices.get(r.symbol) ?? [];
      const last = bars[bars.length - 1];
      const prev = bars[bars.length - 2];
      const change1d = last && prev ? last.adjClose / prev.adjClose - 1 : null;
      if (last && change1d !== null && Math.abs(change1d) * 100 >= r.alertPct) {
        events.push({
          id: `watch-gia-${r.symbol}-${last.date}`,
          symbol: r.symbol,
          kind: "gia",
          date: last.date,
          text: `${r.symbol} ${change1d < 0 ? "giảm" : "tăng"} ${(Math.abs(change1d) * 100).toFixed(1).replace(".", ",")}% phiên ${last.date} (ngưỡng bạn đặt ${r.alertPct}%). Nguồn: FireAnt.`,
          link: null,
        });
      }
      if (newsCsv) {
        for (const n of headlinesForSymbol(newsCsv, r.symbol, 5).filter((x) => x.date >= cutoff)) {
          events.push({ id: `watch-tin-${r.symbol}-${n.link}`, symbol: r.symbol, kind: "tin", date: n.date, text: `${n.source}: ${n.headline}`, link: n.link });
        }
      }
      return {
        symbol: r.symbol,
        sector: data?.universe.find((u) => u.symbol === r.symbol)?.sector ?? null,
        note: r.note,
        alertPct: r.alertPct,
        lastPrice: last ? (last.close ?? last.adjClose) : null,
        lastDate: last?.date ?? null,
        change1d,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      };
    });
    events.sort((a, b) => b.date.localeCompare(a.date) || a.symbol.localeCompare(b.symbol));
    const body: WatchlistResponse = { items, events, maxItems: WATCHLIST_MAX, disclaimer: WATCHLIST_DISCLAIMER };
    return body;
  });

  app.put<{ Params: { symbol: string } }>("/api/watchlist/:symbol", async (request, reply) => {
    const userId = authUserIdOf(request);
    if (!userId) return reply.status(401).send({ error: "Cần đăng nhập (Bearer token)" });
    const symbol = String(request.params.symbol ?? "").toUpperCase();
    const parsed = WatchlistUpsertSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.status(400).send({ error: "Body không hợp lệ", issues: parsed.error.issues });
    const dir = deps.dataDir ?? (await findResearchDataDir(fileURLToPath(import.meta.url)));
    const data = await loadStockData(dir);
    if (!data?.universe.some((u) => u.symbol === symbol)) return reply.status(404).send({ error: `${symbol} không thuộc danh sách VN30 hiện có` });
    const existing = await db
      .select()
      .from(watchlistItem)
      .where(and(eq(watchlistItem.userId, userId), eq(watchlistItem.symbol, symbol)));
    if (existing.length === 0) {
      const count = (await db.select().from(watchlistItem).where(eq(watchlistItem.userId, userId))).length;
      if (count >= WATCHLIST_MAX) return reply.status(400).send({ error: `Tối đa ${WATCHLIST_MAX} mã theo dõi` });
    }
    const nowTs = new Date();
    const [row] = await db
      .insert(watchlistItem)
      .values({ userId, symbol, note: parsed.data.note ?? null, alertPct: parsed.data.alertPct ?? 5, createdAt: nowTs, updatedAt: nowTs })
      .onConflictDoUpdate({
        target: [watchlistItem.userId, watchlistItem.symbol],
        set: {
          ...(parsed.data.note !== undefined ? { note: parsed.data.note } : {}),
          ...(parsed.data.alertPct !== undefined ? { alertPct: parsed.data.alertPct } : {}),
          updatedAt: nowTs,
        },
      })
      .returning();
    return { symbol: row!.symbol, note: row!.note, alertPct: row!.alertPct };
  });

  app.delete<{ Params: { symbol: string } }>("/api/watchlist/:symbol", async (request, reply) => {
    const userId = authUserIdOf(request);
    if (!userId) return reply.status(401).send({ error: "Cần đăng nhập (Bearer token)" });
    const symbol = String(request.params.symbol ?? "").toUpperCase();
    const del = await db
      .delete(watchlistItem)
      .where(and(eq(watchlistItem.userId, userId), eq(watchlistItem.symbol, symbol)))
      .returning();
    if (del.length === 0) return reply.status(404).send({ error: "Mã không có trong danh sách theo dõi" });
    return reply.status(204).send();
  });

  app.get("/api/stock-screen", async (request, reply) => {
    const userId = authUserIdOf(request);
    if (!userId) return reply.status(401).send({ error: "Cần đăng nhập (Bearer token)" });
    const row = await getInvestorProfile(db, userId);
    if (!row) {
      return reply.status(404).send({
        error: "Chưa có hồ sơ nhà đầu tư nên chưa so được từng mã với ngưỡng của bạn",
        hint: "Làm bảng hỏi tại #/profile",
      });
    }
    const band = INVESTOR_PROFILE_BANDS.find((b) => b.id === row.bandId);
    if (!band) return reply.status(500).send({ error: "Hồ sơ lưu bậc không hợp lệ" });
    const dir = deps.dataDir ?? (await findResearchDataDir(fileURLToPath(import.meta.url)));
    const data = await loadStockData(dir);
    if (!data || data.universe.length === 0) {
      return reply.status(503).send({
        error: "Chưa có dữ liệu mã VN30",
        hint: "Chạy: FIREANT_TOKEN=… npx tsx scripts/fetch-vn30-universe.ts",
      });
    }
    try {
      const bandId = row.bandId as InvestorBandId;
      const profile = { ...fitProfileFromJ1(scoreProfile(row.answers, bandId)), constraints: [...row.constraints] };
      const mv = await computeMarketValuation(db, userId, deps.dataDir);
      const holdings = new Map<string, number>();
      for (const it of mv.items) {
        if (it.symbol && it.valueVND !== null && it.valueVND > 0) holdings.set(it.symbol, (holdings.get(it.symbol) ?? 0) + it.valueVND);
      }
      const res = screenStocks({ profile, universe: data.universe, prices: data.prices, index: data.index, holdings });
      const ageDays = data.lastDate ? (now().getTime() - Date.parse(data.lastDate + "T00:00:00Z")) / 86_400_000 : Infinity;
      const body: StockScreenResponse = {
        profile: { band: { id: band.id, label: band.label }, volTolerance: profile.volTolerance, constraints: row.constraints },
        thresholds: res.thresholds,
        data: {
          listSource: data.listSource,
          fetchedAt: data.fetchedAt,
          lastDate: data.lastDate,
          stale: ageDays > STOCK_DATA_STALE_DAYS,
          universeSize: data.universe.length,
        },
        items: res.items,
        counts: res.counts,
        mySectorShares: res.mySectorShares,
        summaryNote: res.summaryNote,
        guide: res.guide,
        defaultView: res.defaultView,
        disclaimer: res.disclaimer,
      };
      return body;
    } catch (err) {
      request.log.error({ err: err instanceof Error ? err.message : String(err) }, "stock-screen failed");
      return reply.status(500).send({ error: "Không tính được bộ lọc mã" });
    }
  });
}
