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
  parseIndexCsv,
  parseStocksCsv,
  parseUniverseCsv,
  scoreProfile,
  screenStocks,
  type InvestorBandId,
  type StockBar,
  type UniverseRow,
} from "@smart-invest/backtest";
import type { StockScreenResponse } from "@smart-invest/shared";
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

export function registerStockScreenRoutes(app: FastifyInstance, db: Db, deps: StockScreenDeps = {}): void {
  const now = deps.now ?? (() => new Date());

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
