/**
 * B3-N37 — H2: GET /api/savings-compare?userId=
 *
 * Sổ tiết kiệm của user (items class `cash` — "Tiền mặt / Tiết kiệm", số dư
 * net-invested pattern portfolio-summary) + bảng lãi suất tham chiếu từ
 * engine savings-rates.ts (MANUAL upkeep). Response:
 *   {holdings: [{name, amount, estInterest12m?}], best: {bank, term, rate},
 *    table: [{bank, term3m, term6m, term12m}], updatedAt, source, disclaimer}
 *
 * estInterest12m = amount × rate12m(best bank)/100 — ước tính thô 1 năm
 * (KHÔNG tính lãi kép/kỳ hạn rút trước) — chỉ để so thị trường.
 * CHỈ thông tin — KHÔNG khuyến nghị chuyển ngân hàng (disclaimer + UI).
 */

import type { FastifyInstance } from "fastify";
import { sql } from "drizzle-orm";
import { savingsRateTable } from "@smart-invest/backtest";
import type { Db } from "../db/repo.js";

export function registerSavingsCompareRoutes(app: FastifyInstance, db: Db): void {
  app.get("/api/savings-compare", async (request, reply) => {
    const query = request.query as { userId?: string };
    const userId = query.userId;
    if (!userId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
      return reply.status(400).send({ error: "userId bắt buộc (uuid hợp lệ)" });
    }

    try {
      // Sổ tiết kiệm = items class 'cash' (seed DB không có class 'savings'
      // riêng — 'Tiền mặt / Tiết kiệm' chính là nơi user để số dư sổ)
      const result = await db.execute(sql`
        SELECT ai.name AS item_name,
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
        WHERE ag.user_id = ${userId} AND ac.code = 'cash'
        GROUP BY ai.id, ai.name
      `);
      const rows = result.rows as unknown as Array<{
        item_name: string;
        amount: string | null;
      }>;

      const table = savingsRateTable();
      const holdings = rows
        .map((r) => ({ name: r.item_name, amount: Number(r.amount) || 0 }))
        .filter((h) => h.amount > 0)
        .map((h) => ({
          name: h.name,
          amount: h.amount,
          // ước tính lãi 1 năm theo best rate (thô — không lãi kép)
          estInterest12m: Math.round((h.amount * table.best.rate) / 100),
        }));

      return reply.send({
        holdings,
        best: table.best,
        table: table.rates,
        updatedAt: table.updatedAt,
        source: table.source,
        disclaimer: table.disclaimer,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      request.log.error({ err: msg }, "savings compare failed");
      return reply.status(500).send({ error: msg });
    }
  });
}
