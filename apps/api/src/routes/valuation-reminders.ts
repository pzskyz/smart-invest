/**
 * B3-N38 — H3: GET /api/valuation-reminders?userId=
 *
 * Tài sản định giá TAY (asset_item.valuation_mode = 'manual' — BĐS/đồ quý...)
 * cần định giá lại định kỳ. Lần định giá gần nhất = transaction type
 * 'revaluation' gần nhất của item; không có → từ item.created_at.
 * Overdue khi quá chu kỳ mặc định 180 ngày (6 tháng).
 *
 * KHÔNG tự gửi email/push — chỉ in-app (Dashboard render + modal ghi
 * revaluation qua POST /api/asset-items/:id/transactions có sẵn).
 * Disclaimer: nhắc chỉ mang tính tham khảo — KHÔNG phải khuyến nghị đầu tư.
 */

import type { FastifyInstance } from "fastify";
import { sql } from "drizzle-orm";
import type { Db } from "../db/repo.js";

export const VALUATION_REMINDER_DISCLAIMER =
  "Nhắc định giá chỉ mang tính tham khảo — KHÔNG phải khuyến nghị đầu tư.";

/** Chu kỳ định giá lại mặc định: 6 tháng (ngày) */
export const VALUATION_CYCLE_DAYS = 180;

export function registerValuationReminderRoutes(app: FastifyInstance, db: Db): void {
  app.get("/api/valuation-reminders", async (request, reply) => {
    const query = request.query as { userId?: string };
    const userId = query.userId;
    if (!userId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
      return reply.status(400).send({ error: "userId bắt buộc (uuid hợp lệ)" });
    }

    try {
      // Lần định giá gần nhất: MAX(revaluation.date) — fallback created_at
      const result = await db.execute(sql`
        SELECT ai.id AS item_id, ai.name AS item_name, ac.name AS class_name,
               COALESCE(
                 (SELECT MAX(t.date) FROM "transaction" t
                  WHERE t.item_id = ai.id AND t.type = 'revaluation'),
                 ai.created_at
               ) AS last_valued_at
        FROM asset_item ai
        JOIN asset_class ac ON ac.id = ai.class_id
        JOIN asset_group ag ON ag.id = ai.group_id
        WHERE ag.user_id = ${userId} AND ai.valuation_mode = 'manual'
        ORDER BY ai.id
      `);
      const rows = result.rows as unknown as Array<{
        item_id: number;
        item_name: string;
        class_name: string;
        last_valued_at: string | Date | null;
      }>;

      const now = Date.now();
      const DAY = 24 * 60 * 60 * 1000;
      const reminders = rows
        .map((r) => {
          const last = r.last_valued_at ? new Date(r.last_valued_at) : null;
          const lastValuedAt = last && !Number.isNaN(last.getTime()) ? last : null;
          const daysSince = lastValuedAt
            ? Math.max(0, Math.floor((now - lastValuedAt.getTime()) / DAY))
            : null;
          return {
            itemId: r.item_id,
            name: r.item_name,
            className: r.class_name,
            lastValuedAt: lastValuedAt ? lastValuedAt.toISOString().slice(0, 10) : null,
            daysSince,
            overdue: daysSince === null ? false : daysSince > VALUATION_CYCLE_DAYS,
          };
        })
        // chưa từng có mốc (created_at null?) → đưa lên đầu, coi như cần định giá
        .sort((a, b) => Number(b.overdue) - Number(a.overdue) || a.itemId - b.itemId);

      return reply.send({
        reminders,
        cycleDays: VALUATION_CYCLE_DAYS,
        disclaimer: VALUATION_REMINDER_DISCLAIMER,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      request.log.error({ err: msg }, "valuation reminders failed");
      return reply.status(500).send({ error: msg });
    }
  });
}
