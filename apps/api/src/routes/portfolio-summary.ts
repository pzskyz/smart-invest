/**
 * B3-N32 — P0: Multi-currency normalize — GET /api/portfolio/summary?userId=
 *
 * Đọc items theo userId → value mỗi item (net invested như risk-xray) → quy
 * đổi về VND:
 *   - currency VND → nguyên gốc;
 *   - currency USD → × tỷ giá gần nhất từ usdvnd.csv (Yahoo B2-N12) — rate +
 *     rateDate ghi vào meta;
 *   - SJC (vàng) giá đã là VND/lượng → không đổi;
 *   - currency khác/không có tỷ giá → KHÔNG vào tổng, liệt kê `unpriced`.
 *
 * Response: {totalVND, byCurrency:[{currency, amount, rate?, rateDate?,
 * amountVND?}], unpriced:[{itemId, currency}], meta:{usdRate, usdRateDate},
 * disclaimer}. KHÔNG khuyến nghị đầu tư.
 */

import type { FastifyInstance } from "fastify";
import { sql } from "drizzle-orm";
import { promises as fs } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { findResearchDataDir } from "@smart-invest/backtest";
import type { Db } from "../db/repo.js";

export const SUMMARY_DISCLAIMER =
  "Tổng quy đổi VND chỉ mang tính tham khảo — KHÔNG phải khuyến nghị đầu tư.";

const USDVND_CSV = "usdvnd.csv";

/** Đọc tỷ giá USD/VND gần nhất từ usdvnd.csv → {rate, date} hoặc null */
export async function latestUsdVndRate(
  dataDir: string,
): Promise<{ rate: number; date: string } | null> {
  try {
    const raw = await fs.readFile(join(dataDir, USDVND_CSV), "utf-8");
    const lines = raw.trim().split("\n");
    let latest: { rate: number; date: string } | null = null;
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",");
      const date = cols[0]?.trim();
      const rate = Number(cols[2]);
      if (/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(rate) && rate > 0) {
        if (!latest || date >= latest.date) latest = { rate, date };
      }
    }
    return latest;
  } catch {
    return null;
  }
}

function dataDirFromModule(): Promise<string> {
  // findResearchDataDir đi lên tìm research/data (đúng root repo)
  return Promise.resolve(findResearchDataDir(fileURLToPath(import.meta.url)));
}

export function registerPortfolioSummaryRoutes(
  app: FastifyInstance,
  db: Db,
  opts: { dataDir?: string } = {},
): void {
  app.get("/api/portfolio/summary", async (request, reply) => {
    const query = request.query as { userId?: string };
    const userId = query.userId;
    if (!userId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
      return reply.status(400).send({ error: "userId bắt buộc (uuid hợp lệ)" });
    }

    try {
      // Value mỗi item (net invested như risk-xray) + currency từ asset_class.code
      const result = await db.execute(sql`
        SELECT ai.id AS item_id, ac.code AS class_code, ac.name AS class_name,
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
        GROUP BY ai.id, ac.code, ac.name
      `);
      const rows = result.rows as unknown as Array<{
        item_id: number;
        class_code: string;
        class_name: string;
        amount: string | null;
      }>;

      // Quy đổi
      const dataDir = opts.dataDir ?? (await dataDirFromModule());
      const usd = await latestUsdVndRate(dataDir);

      const byCurrency = new Map<
        string,
        { currency: string; amount: number; rate?: number; rateDate?: string; amountVND?: number }
      >();
      const unpriced: Array<{ itemId: number; currency: string }> = [];
      let totalVND = 0;

      for (const r of rows) {
        const amount = Number(r.amount) || 0;
        if (amount === 0) continue;

        // class_code = currency ngữ nghĩa: securities/gold/real_estate... mặc định
        // VND; USD chỉ tồn tại qua currency field — dùng class_code làm proxy
        // currency (khớp CLASS_DEFAULTS: crypto=USD, gold=SJC, còn lại VND).
        const currency =
          r.class_code === "crypto"
            ? "USD"
            : r.class_code === "gold"
              ? "SJC"
              : "VND";

        const entry = byCurrency.get(currency) ?? { currency, amount: 0 };
        entry.amount += amount;
        byCurrency.set(currency, entry);

        if (currency === "VND") {
          entry.amountVND = (entry.amountVND ?? 0) + amount;
          totalVND += amount;
        } else if (currency === "USD" && usd) {
          entry.rate = usd.rate;
          entry.rateDate = usd.date;
          entry.amountVND = (entry.amountVND ?? 0) + amount * usd.rate;
          totalVND += amount * usd.rate;
        } else if (currency === "SJC") {
          // Vàng SJC giá đã là VND/lượng → cộng thẳng
          entry.amountVND = (entry.amountVND ?? 0) + amount;
          totalVND += amount;
        } else {
          unpriced.push({ itemId: r.item_id, currency });
        }
      }

      const byCurrencyList = Array.from(byCurrency.values()).map((e) => ({
        currency: e.currency,
        amount: e.amount,
        ...(e.rate !== undefined ? { rate: e.rate } : {}),
        ...(e.rateDate !== undefined ? { rateDate: e.rateDate } : {}),
        ...(e.amountVND !== undefined ? { amountVND: e.amountVND } : {}),
      }));

      return reply.send({
        totalVND,
        byCurrency: byCurrencyList,
        unpriced,
        meta: usd
          ? { usdRate: usd.rate, usdRateDate: usd.date }
          : {},
        disclaimer: SUMMARY_DISCLAIMER,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      request.log.error({ err: msg }, "portfolio summary failed");
      return reply.status(500).send({ error: msg });
    }
  });
}
