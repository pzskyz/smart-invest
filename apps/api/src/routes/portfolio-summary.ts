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
import { fileURLToPath } from "node:url";
import { findResearchDataDir } from "@smart-invest/backtest";
import { SNAPSHOT_STALE_DAYS as SHARED_SNAPSHOT_STALE_DAYS, valueItem } from "@smart-invest/shared";
import type { Db } from "../db/repo.js";
import { resolveUser } from "../ownership.js";
import { VALUATION_CYCLE_DAYS } from "./valuation-reminders.js";
import { createAutoPriceFetcher, loadAutoPriceData, type AutoPriceFetcher, type AutoPriceInput } from "../auto-price.js";
import { latestUsdVndRate } from "../research-data.js";
import { snapshotKeyFor } from "../snapshot-key.js";

export const SUMMARY_DISCLAIMER =
  "Tổng quy đổi VND chỉ mang tính tham khảo — KHÔNG phải khuyến nghị đầu tư.";

/** Giữ export cũ (stress-test dùng) — implementation chuyển sang `../research-data.js`. */
export { latestUsdVndRate };

export function dataDirFromModule(): Promise<string> {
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


// ── si-market-valuation (03/12): giá trị ƯỚC TÍNH theo giá thị trường ─────────────────────
// Tổng "vốn đã bỏ vào" ở trên giữ nguyên (X-Ray / Stress / J4 vẫn dùng). Lớp dưới đây định
// giá từng khoản theo thứ tự ưu tiên, ghi rõ CĂN CỨ từng khoản (không trộn lẫn ngầm):
//   1. price_snapshot — khoản có mã (meta.symbol) + có giá snapshot + đang giữ số lượng > 0:
//      giá trị = số lượng đang giữ × giá snapshot gần nhất (cùng tiền tệ của khoản).
//   2. revaluation — có giao dịch "Định giá lại": giá trị lần định giá gần nhất + dòng
//      mua/bán/nạp/rút SAU mốc đó.
//   3. net_invested — không có cả hai: dùng vốn đã bỏ vào.
// Mỗi căn cứ có ngày "asOf" và cờ cũ (stale) để người dùng biết số đã lỗi thời.

export const SNAPSHOT_STALE_DAYS = SHARED_SNAPSHOT_STALE_DAYS;
/** Giới hạn số mã mỗi lần làm mới (tránh dội nguồn giá). */
export const MAX_REFRESH_SYMBOLS = 30;
export const REVALUATION_STALE_DAYS = VALUATION_CYCLE_DAYS;
export const MARKET_VALUATION_LABEL =
  "Giá trị ước tính: theo giá thị trường gần nhất đã lưu (khoản có mã), lần định giá lại gần nhất, hoặc vốn đã bỏ vào nếu chưa có giá — tham khảo, không phải tư vấn đầu tư.";

export type MarketBasis = "price_snapshot" | "revaluation" | "net_invested";

export interface MarketItem {
  itemId: number;
  name: string;
  assetClassCode: string;
  currency: string;
  basis: MarketBasis;
  symbol: string | null;
  /** si-assets-3: khoá tra cứu price_snapshot (mã, hoặc GOLD_VND_CHI… cho vàng); null = không định giá tự động. */
  snapshotKey: string | null;
  qtyHeld: number;
  /** Giá dùng định giá (snapshot) — null nếu căn cứ khác */
  price: number | null;
  /** Nguồn + ngày dữ liệu của giá snapshot (vd "coingecko×usdvnd@2026-12-03"); null nếu căn cứ khác. */
  priceSource: string | null;
  /** Ngày của căn cứ (snapshot / định giá lại) — null nếu net_invested */
  asOf: string | null;
  stale: boolean;
  valueNative: number;
  netInvestedNative: number;
  /** null khi tiền tệ không quy đổi được (khoản nằm ngoài tổng) */
  valueVND: number | null;
  netInvestedVND: number | null;
}

export interface MarketValuation {
  totalVND: number;
  netInvestedVND: number;
  /** totalVND − netInvestedVND (trên cùng tập khoản quy đổi được) */
  diffVND: number;
  byBasis: Record<MarketBasis, { count: number; valueVND: number }>;
  staleCount: number;
  items: MarketItem[];
  label: string;
}

function toVND(amount: number, currency: string, usd: { rate: number } | null): number | null {
  if (currency === "VND" || currency === "SJC") return amount;
  if (currency === "USD" && usd) return amount * usd.rate;
  return null;
}

export async function computeMarketValuation(
  db: Db,
  userId: string,
  dataDir?: string,
  now: Date = new Date(),
): Promise<MarketValuation> {
  const itemsRes = await db.execute(sql`
    SELECT ai.id AS item_id, ai.name AS item_name, ai.currency AS item_currency, ai.unit AS item_unit,
           ac.code AS class_code, NULLIF(UPPER(TRIM(ai.meta->>'symbol')), '') AS symbol
    FROM asset_item ai
    JOIN asset_class ac ON ac.id = ai.class_id
    JOIN asset_group ag ON ag.id = ai.group_id
    WHERE ag.user_id = ${userId}
    ORDER BY ai.id
  `);
  // si-assets-3 (D3): khoá snapshot theo loại (mã chứng khoán/coin, hoặc GOLD_<tiền tệ>_<đơn vị> cho vàng).
  const itemRows = itemsRes.rows as unknown as Array<{
    item_id: number; item_name: string; item_currency: string | null; item_unit: string | null;
    class_code: string; symbol: string | null;
  }>;
  const keyOf = (r: (typeof itemRows)[number]) =>
    snapshotKeyFor({ symbol: r.symbol, classCode: r.class_code, currency: r.item_currency, unit: r.item_unit });
  const keys = [...new Set(itemRows.map(keyOf).filter((k): k is string => k !== null))];
  const snapByKey = new Map<string, { price: string; ts: Date; source: string }>();
  if (keys.length > 0) {
    const snapRes = await db.execute(sql`
      SELECT DISTINCT ON (symbol) symbol, price, ts, source
      FROM price_snapshot
      WHERE symbol IN (${sql.join(keys.map((k) => sql`${k}`), sql`, `)})
      ORDER BY symbol, ts DESC
    `);
    for (const r of snapRes.rows as unknown as Array<{ symbol: string; price: string; ts: string | Date; source: string }>) {
      snapByKey.set(r.symbol, { price: r.price, ts: new Date(r.ts), source: r.source });
    }
  }
  const txRes = await db.execute(sql`
    SELECT t.item_id, t.type, t.qty, t.price, t.date
    FROM "transaction" t
    JOIN asset_item ai ON ai.id = t.item_id
    JOIN asset_group ag ON ag.id = ai.group_id
    WHERE ag.user_id = ${userId}
    ORDER BY t.date, t.id
  `);
  const txByItem = new Map<number, Array<{ type: string; qty: number; price: number; date: Date }>>();
  for (const t of txRes.rows as unknown as Array<{ item_id: number; type: string; qty: string | null; price: string | null; date: string | Date }>) {
    const list = txByItem.get(t.item_id) ?? [];
    list.push({ type: t.type, qty: Number(t.qty ?? 0) || 0, price: Number(t.price ?? 0) || 0, date: new Date(t.date) });
    txByItem.set(t.item_id, list);
  }

  const dir = dataDir ?? (await dataDirFromModule());
  const usd = await latestUsdVndRate(dir);
  const DAY = 24 * 60 * 60 * 1000;
  const ageDays = (d: Date) => Math.floor((now.getTime() - d.getTime()) / DAY);

  const out: MarketValuation = {
    totalVND: 0,
    netInvestedVND: 0,
    diffVND: 0,
    byBasis: {
      price_snapshot: { count: 0, valueVND: 0 },
      revaluation: { count: 0, valueVND: 0 },
      net_invested: { count: 0, valueVND: 0 },
    },
    staleCount: 0,
    items: [],
    label: MARKET_VALUATION_LABEL,
  };

  for (const r of itemRows) {
    const snapshotKey = keyOf(r);
    const snap = snapshotKey ? snapByKey.get(snapshotKey) : undefined;
    // si-assets-2 (D4): MỘT NGUỒN SỐ với trang Tài sản — valueItem (packages/shared).
    const v = valueItem({
      txs: txByItem.get(r.item_id) ?? [],
      snapshotPrice: snap?.price ?? null,
      snapshotAt: snap?.ts ?? null,
    });
    const basis: MarketBasis = v.basis;
    const valueNative = v.value;
    const netInvested = v.netInvested;
    const qtyHeld = v.qtyHeld;
    // `price` của API chỉ là giá snapshot (null với căn cứ khác) — giữ nguyên hợp đồng cũ.
    const price = basis === "price_snapshot" ? v.price : null;
    const asOf = v.asOf;
    const stale =
      basis === "price_snapshot" && asOf !== null
        ? ageDays(asOf) > SNAPSHOT_STALE_DAYS
        : basis === "revaluation" && asOf !== null
          ? ageDays(asOf) > REVALUATION_STALE_DAYS
          : false;
    if (valueNative === 0 && netInvested === 0 && qtyHeld === 0) continue;

    const stored = (r.item_currency ?? "").trim().toUpperCase();
    const currency = SUPPORTED_CURRENCIES.has(stored) ? stored : classDerivedCurrency(r.class_code);
    const valueVND = toVND(valueNative, currency, usd);
    const netInvestedVND = toVND(netInvested, currency, usd);

    out.items.push({
      itemId: r.item_id,
      name: r.item_name,
      assetClassCode: r.class_code,
      currency,
      basis,
      symbol: r.symbol,
      snapshotKey,
      qtyHeld,
      price,
      priceSource: basis === "price_snapshot" ? (snap?.source ?? null) : null,
      asOf: asOf ? asOf.toISOString().slice(0, 10) : null,
      stale,
      valueNative,
      netInvestedNative: netInvested,
      valueVND,
      netInvestedVND,
    });
    if (valueVND !== null && netInvestedVND !== null) {
      out.totalVND += valueVND;
      out.netInvestedVND += netInvestedVND;
      out.byBasis[basis].count += 1;
      out.byBasis[basis].valueVND += valueVND;
      if (stale) out.staleCount += 1;
    }
  }
  out.diffVND = out.totalVND - out.netInvestedVND;
  return out;
}

export function registerPortfolioSummaryRoutes(
  app: FastifyInstance,
  db: Db,
  opts: { dataDir?: string; fetchAutoPrice?: AutoPriceFetcher } = {},
): void {
  // si-market-valuation + si-assets-3 (D3): POST /api/portfolio/refresh-prices — lấy giá mới cho các
  // khoản định giá TỰ ĐỘNG của CHÍNH user (token): chứng khoán (mã), crypto (mã), vàng (không cần mã).
  // Lưu price_snapshot (kèm nguồn + thời điểm của giá), trả định giá thị trường đã cập nhật.
  // Mọi thất bại đều trả lý do cụ thể theo từng khoản — không im lặng. Không nhận userId.
  app.post("/api/portfolio/refresh-prices", {
    config: { rateLimit: { max: 6, timeWindow: "1 minute" } },
  }, async (request, reply) => {
    const owner = resolveUser(request, (request.body as { userId?: unknown } | null)?.userId);
    if (!owner.ok) return reply.status(owner.status).send({ error: owner.error });
    const userId = owner.userId;
    const itemRes = await db.execute(sql`
      SELECT ai.name AS item_name, ai.currency AS item_currency, ai.unit AS item_unit,
             ac.code AS class_code, NULLIF(UPPER(TRIM(ai.meta->>'symbol')), '') AS symbol
      FROM asset_item ai
      JOIN asset_class ac ON ac.id = ai.class_id
      JOIN asset_group ag ON ag.id = ai.group_id
      WHERE ag.user_id = ${userId} AND ai.valuation_mode = 'auto'
      ORDER BY ai.id
    `);
    type Row = { item_name: string; item_currency: string | null; item_unit: string | null; class_code: string; symbol: string | null };
    const rows = itemRes.rows as unknown as Row[];
    // Gộp theo khoá snapshot: 2 khoản cùng mã (hoặc cùng đơn vị vàng) chỉ gọi nguồn 1 lần.
    const targets = new Map<string, { input: AutoPriceInput; name: string }>();
    const refreshed: Array<{ key: string; symbol: string | null; name: string; price: number; source: string; asOf: string }> = [];
    const failed: Array<{ key: string | null; symbol: string | null; name: string; error: string }> = [];
    for (const r of rows) {
      const input: AutoPriceInput = { symbol: r.symbol ?? null, classCode: r.class_code, currency: r.item_currency ?? "VND", unit: r.item_unit };
      const key = snapshotKeyFor(input);
      if (!key) {
        failed.push({ key: null, symbol: r.symbol, name: r.item_name, error: r.class_code === "securities" || r.class_code === "crypto" ? "chưa có mã — bấm Sửa để thêm mã" : "loại tài sản này chưa định giá tự động" });
        continue;
      }
      if (!targets.has(key)) targets.set(key, { input, name: r.item_name });
    }
    const dir = opts.dataDir ?? (await dataDirFromModule());
    const fetchAutoPrice = opts.fetchAutoPrice ?? createAutoPriceFetcher(await loadAutoPriceData(dir));
    for (const [key, { input, name }] of [...targets.entries()].slice(0, MAX_REFRESH_SYMBOLS)) {
      try {
        const q = await fetchAutoPrice(input);
        const price = q ? Number(q.price) : NaN;
        if (!q || !Number.isFinite(price) || price <= 0) {
          failed.push({ key, symbol: input.symbol ?? null, name, error: "nguồn giá không có dữ liệu cho mã này" });
          continue;
        }
        await db.execute(sql`
          INSERT INTO price_snapshot (symbol, ts, price, source) VALUES (${key}, ${q.asOf}, ${q.price}, ${q.source})
          ON CONFLICT (symbol, ts) DO NOTHING
        `);
        refreshed.push({ key, symbol: input.symbol ?? null, name, price, source: q.source, asOf: q.asOf.toISOString() });
      } catch (err) {
        failed.push({ key, symbol: input.symbol ?? null, name, error: err instanceof Error ? err.message : String(err) });
      }
    }
    const market = await computeMarketValuation(db, userId, opts.dataDir);
    return reply.send({ refreshed, failed, market });
  });

  app.get("/api/portfolio/summary", async (request, reply) => {
    const owner = resolveUser(request, (request.query as { userId?: string }).userId);
    if (!owner.ok) return reply.status(owner.status).send({ error: owner.error });
    const userId = owner.userId;

    try {
      const sum = await computePortfolioSummary(db, userId, opts.dataDir);
      const market = await computeMarketValuation(db, userId, opts.dataDir);
      return reply.send({
        market,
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
