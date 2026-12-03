/**
 * B3-N25 — G2 phần 1: GET /api/risk-xray?userId=<uuid>
 *
 * Giá trị mỗi class lấy từ computePortfolioSummary().holdings (B3-N32): đã QUY ĐỔI VND theo
 * asset_item.currency, theo VỐN ĐÃ BỎ VÀO (giá vốn ròng), chưa theo giá thị trường — KHÔNG cộng
 * thô qty×price khác tiền tệ → computeRiskXray (engine B3-N25).
 *
 * Response: { totalAmount, byFactor, overlapWarnings, diversificationScore,
 * disclaimer } — disclaimer KHÔNG khuyến nghị đầu tư (render từ response).
 * Graceful: userId không có items → { years... } rỗng tương đương
 * (totalAmount 0, byFactor []).
 */

import type { FastifyInstance } from "fastify";
import { computeRiskXray } from "@smart-invest/backtest";
import type { Db } from "../db/repo.js";
import {
  VALUATION_BASIS,
  VALUATION_BASIS_LABEL,
  aggregateHoldingsByClass,
  computePortfolioSummary,
} from "./portfolio-summary.js";

export const XRAY_DISCLAIMER =
  "Phân tích tham khảo — KHÔNG phải khuyến nghị mua/bán đầu tư.";

export function registerRiskXrayRoutes(
  app: FastifyInstance,
  db: Db,
  opts: { dataDir?: string } = {},
): void {
  app.get("/api/risk-xray", async (request, reply) => {
    const query = request.query as { userId?: string };
    const userId = query.userId;
    if (!userId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
      return reply.status(400).send({ error: "userId bắt buộc (uuid hợp lệ)" });
    }

    try {
      const summary = await computePortfolioSummary(db, userId, opts.dataDir);
      const allocations = aggregateHoldingsByClass(summary.holdings);
      const xray = computeRiskXray(allocations);
      return reply.send({
        ...xray,
        valuationBasis: VALUATION_BASIS,
        valuationBasisLabel: VALUATION_BASIS_LABEL,
        unpriced: summary.unpriced,
        warnings: summary.warnings,
        disclaimer: XRAY_DISCLAIMER,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      request.log.error({ err: msg }, "risk-xray failed");
      return reply.status(500).send({ error: msg });
    }
  });
}
