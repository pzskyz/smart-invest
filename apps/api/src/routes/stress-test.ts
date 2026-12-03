/**
 * B3-N27 — G3: GET /api/stress-test?userId=<uuid>
 *
 * Pillar scores đọc từ research/data/gri_daily.csv phiên mới nhất (market/
 * macro component thật từ cron B3-N17; sentiment = TB sentiment_scored.csv
 * ngày mới nhất ×100). Engine computeStressTest (sensitivity empirical từ
 * std daily return VNINDEX dataset 5 năm — pattern Q09; trụ khác conservative
 * tham chiếu market — đánh dấu trong response).
 *
 * Graceful: gri_daily.csv thiếu/user không có tài sản → scenarios [].
 * KHÔNG đụng composite GRI.
 */

import type { FastifyInstance } from "fastify";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  computeStressTest,
  loadCsv,
  findResearchDataDir,
  type ClassAllocation,
} from "@smart-invest/backtest";
import type { PriceSeries } from "@smart-invest/shared";
import type { Db } from "../db/repo.js";
import {
  VALUATION_BASIS,
  VALUATION_BASIS_LABEL,
  aggregateHoldingsByClass,
  computePortfolioSummary,
} from "./portfolio-summary.js";
import { fileURLToPath } from "node:url";

export const STRESS_DISCLAIMER =
  "Mô phỏng dựa trên dữ liệu lịch sử — tham khảo, KHÔNG phải tư vấn mua/bán đầu tư.";

function readLastTwoGri(
  csvPath: string,
): Array<{ date: string; market: number; macro: number }> | null {
  if (!existsSync(csvPath)) return null;
  const lines = readFileSync(csvPath, "utf-8").trim().split("\n");
  if (lines.length < 3) return null; // header + ≥2 phiên
  const out: Array<{ date: string; market: number; macro: number }> = [];
  for (let i = 1; i < lines.length; i++) {
    const [date, , marketStr, macroStr] = lines[i].split(",");
    const market = Number(marketStr);
    const macro = Number(macroStr);
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(market)) {
      out.push({ date, market, macro: Number.isFinite(macro) ? macro : 0 });
    }
  }
  if (out.length < 2) return null;
  return out.slice(-2);
}

/** Sentiment trung bình ngày mới nhất trong sentiment_scored.csv (0–1 → 0–100). */
function readLatestSentiment(sentPath: string): number | null {
  if (!existsSync(sentPath)) return null;
  const lines = readFileSync(sentPath, "utf-8").trim().split("\n");
  if (lines.length < 2) return null;
  let latestDate = "";
  let sum = 0;
  let n = 0;
  for (let i = lines.length - 1; i >= 1; i--) {
    const cols = lines[i].split(",");
    const date = cols[0]?.trim();
    const s = Number(cols[5]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(s)) continue;
    if (!latestDate) latestDate = date;
    if (date !== latestDate) break;
    sum += s;
    n++;
  }
  return n === 0 ? null : (sum / n) * 100;
}

/** dataDir: thư mục dữ liệu nghiên cứu (mặc định research/data thật). Test PHẢI truyền
 * thư mục tạm — route chỉ ĐỌC, không bao giờ ghi vào dataDir. */
export function registerStressTestRoutes(
  app: FastifyInstance,
  db: Db,
  opts: { dataDir?: string } = {},
): void {
  app.get("/api/stress-test", async (request, reply) => {
    const query = request.query as { userId?: string };
    const userId = query.userId;
    if (!userId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
      return reply.status(400).send({ error: "userId bắt buộc (uuid hợp lệ)" });
    }

    try {
      // Giá trị mỗi class: computePortfolioSummary().holdings (B3-N32) — quy đổi VND theo
      // asset_item.currency, theo vốn đã bỏ vào; KHÔNG cộng thô qty×price khác tiền tệ.
      const summary = await computePortfolioSummary(db, userId, opts.dataDir);
      const classAllocations: ClassAllocation[] = aggregateHoldingsByClass(summary.holdings);
      const basisFields = {
        valuationBasis: VALUATION_BASIS,
        valuationBasisLabel: VALUATION_BASIS_LABEL,
        unpriced: summary.unpriced,
        warnings: summary.warnings,
      };

      if (classAllocations.length === 0) {
        return reply.send({ scenarios: [], ...basisFields, disclaimer: STRESS_DISCLAIMER });
      }

      // Pillar scores từ gri_daily.csv phiên mới nhất + sentiment ngày mới nhất
      // (findResearchDataDir từ file:// URL — pattern B3-N09b/B3-N25)
      const dataDir = opts.dataDir ?? (await findResearchDataDir(fileURLToPath(import.meta.url)));
      const gri = readLastTwoGri(join(dataDir, "gri_daily.csv"));
      const latest = gri ? gri[gri.length - 1] : null;
      const pillarScores = {
        market: latest?.market ?? 0,
        macro: latest?.macro ?? 0,
        sentiment: readLatestSentiment(join(dataDir, "sentiment_scored.csv")) ?? 0,
      };

      // Serieses cho sensitivity empirical (VNINDEX)
      const vnindex = await loadCsv(join(dataDir, "vnindex.csv")).catch(() => null);
      const serieses = new Map<string, PriceSeries>();
      if (vnindex) serieses.set("VNINDEX", vnindex);

      const stress = computeStressTest(classAllocations, pillarScores, serieses);
      return reply.send({ ...stress, pillarScores, ...basisFields });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      request.log.error({ err: msg }, "stress-test failed");
      return reply.status(500).send({ error: msg });
    }
  });
}
