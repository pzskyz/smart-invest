/**
 * B3-N32 — P0: Multi-currency normalize — GET /api/portfolio/summary?userId=
 *
 * Đọc items theo userId → value mỗi item = VỐN ĐÃ BỎ VÀO (net invested như risk-xray;
 * KHÔNG phải giá thị trường) → quy đổi về VND theo asset_item.currency:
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

export interface PortfolioHolding {
  assetClassCode: string;
  currency: string;
  /** Giá trị đã quy đổi VND (cùng quy tắc B3-N32) */
  amountVND: number;
}

export interface PortfolioSummary {
  totalVND: number;
  byCurrency: Array<{
    currency: string;
    amount: number;
    rate?: number;
    rateDate?: string;
    amountVND?: number;
  }>;
  unpriced: Array<{ itemId: number; currency: string }>;
  usd: { rate: number; date: string } | null;
  /** Giá trị VND theo asset_class (cho J4 gap) — chỉ tài sản đã định giá được, amount ≠ 0 */
  holdings: PortfolioHolding[];
  /** Khoản có tiền tệ ngoài danh sách hỗ trợ → đã dùng suy từ asset_class (hành vi cũ) */
  warnings: PortfolioWarning[];
}

/** Gộp holdings (đã quy đổi VND) theo asset_class, chỉ giữ tổng > 0 — đầu vào X-Ray / Stress-test. */
export function aggregateHoldingsByClass(
  holdings: PortfolioHolding[],
): Array<{ assetClass: string; amount: number }> {
  const byClass = new Map<string, number>();
  for (const h of holdings) byClass.set(h.assetClassCode, (byClass.get(h.assetClassCode) ?? 0) + h.amountVND);
  return [...byClass.entries()].map(([assetClass, amount]) => ({ assetClass, amount })).filter((x) => x.amount > 0);
}

export interface PortfolioWarning {
  itemId: number;
  itemName: string;
  storedCurrency: string | null;
  usedCurrency: string;
  reason: string;
}

/** Tiền tệ hỗ trợ quy đổi (khớp CURRENCY_OPTIONS ở Assets UI, trừ "Khác"). */
export const SUPPORTED_CURRENCIES = new Set(["VND", "USD", "SJC"]);

/** Hành vi cũ B3-N32 — chỉ còn dùng làm phương án dự phòng có cảnh báo. */
function classDerivedCurrency(classCode: string): string {
  return classCode === "crypto" ? "USD" : classCode === "gold" ? "SJC" : "VND";
}

/**
 * Bản chất giá trị trong summary: VỐN ĐÃ BỎ VÀO (giá vốn ròng = tiền đã đưa vào trừ tiền đã rút ra), KHÔNG theo
 * giá thị trường, KHÔNG tính định giá lại (revaluation) hay price snapshot.
 */
export const VALUATION_BASIS = "net_invested" as const;
export const VALUATION_BASIS_LABEL =
  "Theo vốn đã bỏ vào (giá vốn ròng = tiền đã đưa vào trừ tiền đã rút ra), chưa theo giá thị trường.";

/**
 * Tính tổng gia sản quy VND (B3-N32). Dùng chung cho route summary và J4 gap để J4
 * KHÔNG quy đổi lại theo cách riêng.
 */
export async function computePortfolioSummary(
  db: Db,
  userId: string,
  dataDir?: string,
): Promise<PortfolioSummary> {
  // Value mỗi item (net invested như risk-xray) + currency từ asset_class.code
  const result = await db.execute(sql`
    SELECT ai.id AS item_id, ai.name AS item_name, ai.currency AS item_currency,
           ac.code AS class_code, ac.name AS class_name,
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
    GROUP BY ai.id, ai.name, ai.currency, ac.code, ac.name
  `);
  const rows = result.rows as unknown as Array<{
    item_id: number;
    item_name: string;
    item_currency: string | null;
    class_code: string;
    class_name: string;
    amount: string | null;
  }>;

  // Quy đổi
  const dir = dataDir ?? (await dataDirFromModule());
  const usd = await latestUsdVndRate(dir);

  const byCurrency = new Map<
    string,
    { currency: string; amount: number; rate?: number; rateDate?: string; amountVND?: number }
  >();
  const unpriced: Array<{ itemId: number; currency: string }> = [];
  const holdings: PortfolioHolding[] = [];
  const warnings: PortfolioWarning[] = [];
  let totalVND = 0;

  for (const r of rows) {
    const amount = Number(r.amount) || 0;
    if (amount === 0) continue;

    // Tiền tệ lấy từ asset_item.currency (đúng dữ liệu người dùng nhập). Chỉ khi giá trị
    // không thuộc danh sách hỗ trợ (NULL / "Khác" / tự gõ) mới GIỮ hành vi cũ (suy từ
    // asset_class: crypto=USD, gold=SJC, còn lại VND) và ghi vào warnings — không đoán thầm.
    const stored = (r.item_currency ?? "").trim().toUpperCase();
    let currency: string;
    if (SUPPORTED_CURRENCIES.has(stored)) {
      currency = stored;
    } else {
      currency = classDerivedCurrency(r.class_code);
      warnings.push({
        itemId: r.item_id,
        itemName: r.item_name,
        storedCurrency: r.item_currency,
        usedCurrency: currency,
        reason:
          "Tiền tệ của khoản này không thuộc danh sách hỗ trợ (VND/USD/SJC) — tạm suy theo loại tài sản; hãy sửa tiền tệ của khoản.",
      });
    }

    const entry = byCurrency.get(currency) ?? { currency, amount: 0 };
    entry.amount += amount;
    byCurrency.set(currency, entry);

    if (currency === "VND") {
      entry.amountVND = (entry.amountVND ?? 0) + amount;
      totalVND += amount;
      holdings.push({ assetClassCode: r.class_code, currency, amountVND: amount });
    } else if (currency === "USD" && usd) {
      entry.rate = usd.rate;
      entry.rateDate = usd.date;
      entry.amountVND = (entry.amountVND ?? 0) + amount * usd.rate;
      totalVND += amount * usd.rate;
      holdings.push({ assetClassCode: r.class_code, currency, amountVND: amount * usd.rate });
    } else if (currency === "SJC") {
      // Vàng SJC giá đã là VND/lượng → cộng thẳng
      entry.amountVND = (entry.amountVND ?? 0) + amount;
      totalVND += amount;
      holdings.push({ assetClassCode: r.class_code, currency, amountVND: amount });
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
  return { totalVND, byCurrency: byCurrencyList, unpriced, usd, holdings, warnings };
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
      const sum = await computePortfolioSummary(db, userId, opts.dataDir);
      return reply.send({
        totalVND: sum.totalVND,
        byCurrency: sum.byCurrency,
        unpriced: sum.unpriced,
        warnings: sum.warnings,
        meta: {
          ...(sum.usd ? { usdRate: sum.usd.rate, usdRateDate: sum.usd.date } : {}),
          valuationBasis: VALUATION_BASIS,
          valuationBasisLabel: VALUATION_BASIS_LABEL,
        },
        disclaimer: SUMMARY_DISCLAIMER,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      request.log.error({ err: msg }, "portfolio summary failed");
      return reply.status(500).send({ error: msg });
    }
  });
}
