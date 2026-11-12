/**
 * B3-N25 — G2 phần 1: GET /api/risk-xray?userId=<uuid>
 *
 * Đọc asset_item + asset_class + transactions theo userId → tính amount mỗi
 * class (net invested = SUM(buy + deposit − sell − withdraw) × price; fee
 * không trừ vào amount) → computeRiskXray (engine B3-N25).
 *
 * Response: { totalAmount, byFactor, overlapWarnings, diversificationScore,
 * disclaimer } — disclaimer KHÔNG khuyến nghị đầu tư (render từ response).
 * Graceful: userId không có items → { years... } rỗng tương đương
 * (totalAmount 0, byFactor []).
 */

import type { FastifyInstance } from "fastify";
import { sql } from "drizzle-orm";
import { computeRiskXray } from "@smart-invest/backtest";
import type { Db } from "../db/repo.js";

export const XRAY_DISCLAIMER =
  "Phân tích tham khảo mức độ tập trung rủi ro — KHÔNG phải khuyến nghị đầu tư.";

interface ClassAmountRow {
  class_code: string;
  amount: string | null;
}

export function registerRiskXrayRoutes(app: FastifyInstance, db: Db): void {
  app.get("/api/risk-xray", async (request, reply) => {
    const query = request.query as { userId?: string };
    const userId = query.userId;
    if (!userId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
      return reply.status(400).send({ error: "userId bắt buộc (uuid hợp lệ)" });
    }

    try {
      // Net invested mỗi class: (buy + deposit − sell − withdraw) × price.
      // dividend/fee/revaluation/interest... không tính vào amount (chỉ dòng tiền).
      const result = await db.execute(sql`
        SELECT ac.code AS class_code,
               COALESCE(SUM(
                 CASE
                   WHEN t.type IN ('buy', 'deposit') THEN t.qty * t.price
                   WHEN t.type IN ('sell', 'withdraw') THEN -(t.qty * t.price)
                   ELSE 0
                 END
               ), 0) AS amount
        FROM asset_item ai
        JOIN asset_class ac ON ac.id = ai.class_id
        JOIN asset_group ag ON ag.id = ai.group_id
        LEFT JOIN "transaction" t ON t.item_id = ai.id
        WHERE ag.user_id = ${userId}
        GROUP BY ac.code
      `);
      const rows = result.rows as unknown as ClassAmountRow[];

      const allocations = rows
        .map((r) => ({ assetClass: r.class_code, amount: Number(r.amount) || 0 }))
        .filter((r) => r.amount > 0);

      const xray = computeRiskXray(allocations);
      return reply.send({ ...xray, disclaimer: XRAY_DISCLAIMER });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      request.log.error({ err: msg }, "risk-xray failed");
      return reply.status(500).send({ error: msg });
    }
  });
}
