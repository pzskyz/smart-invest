import { valueItem, type ItemValuation } from "@smart-invest/shared";
import { type AssetItemWithPrice, type Transaction } from "../api";

// ── IRR (XIRR) cho tài sản dòng tiền ──────────────────────────────────────
// Tính XIRR bằng Newton-Raphson trên NPV(dated cashflow) = 0.
// cashflows: mảng { date, amount } (amount < 0 = dòng vốn ra, > 0 = dòng tiền thu).
// Trả về null nếu < 2 dòng tiền hoặc không hội tụ.
export function computeXIRR(
  cashflows: { date: Date; amount: number }[],
  guess = 0.1,
  maxIter = 100,
): number | null {
  if (cashflows.length < 2) return null;
  const t0 = cashflows[0].date.getTime();
  //NPV(x) = sum(amount_i / (1+x)^((t_i - t0)/365))
  const npv = (x: number): number => {
    let sum = 0;
    for (const cf of cashflows) {
      const years = (cf.date.getTime() - t0) / (365.24 * 24 * 3600 * 1000);
      sum += cf.amount / Math.pow(1 + x, years);
    }
    return sum;
  };
  const dnpv = (x: number): number => {
    let sum = 0;
    for (const cf of cashflows) {
      const years = (cf.date.getTime() - t0) / (365.24 * 24 * 3600 * 1000);
      sum -= (years * cf.amount) / Math.pow(1 + x, years + 1);
    }
    return sum;
  };
  let x = guess;
  for (let i = 0; i < maxIter; i++) {
    const f = npv(x);
    const df = dnpv(x);
    if (Math.abs(f) < 1e-6) return x * 100; // %
    if (Math.abs(df) < 1e-12) break;
    const xNext = x - f / df;
    if (!Number.isFinite(xNext)) break;
    if (Math.abs(xNext - x) < 1e-8) return xNext * 100;
    x = xNext;
    // Newton-Raphson diverges guard
    if (x < -0.9999) x = -0.9999;
    if (x > 1e6) break;
  }
  // Kiểm tra hội tụ cuối
  return Math.abs(npv(x)) < 1 ? x * 100 : null;
}

/**
 * Tóm tắt 1 tài sản = định giá từ `valueItem` (packages/shared — CÙNG NGUỒN SỐ với
 * định giá thị trường của API) + các chỉ số dòng tiền chỉ hiển thị trên web.
 *
 * si-assets-2 (D4): qtyHeld / giá vốn / giá hiện tại / giá trị / lãi lỗ lấy từ
 * valueItem, không tự tính lại ở đây. Tên trường cũ được giữ làm bí danh.
 */
export type ItemSummary = ItemValuation & {
  /** = costBasis (giá vốn phần đang giữ + vốn góp). */
  totalCost: number;
  /** = price (giá đơn vị dùng định giá); null khi chưa có giá. */
  currentPrice: number | null;
  /** = value theo căn cứ (chưa có giá → tạm tính theo vốn đã bỏ vào). */
  currentValue: number;
  /** = pnl (so với giá vốn); null khi chưa có giá hiện tại. */
  totalPnl: number | null;
  // ── Cashflow-mode fields (cho tài sản dòng tiền: cho thuê, cho vay, điện mặt trời...)
  totalCashflowReceived: number;  // tổng dòng tiền đã thu (interest+dividend+rental_income)
  monthsHeld: number;             // số tháng đã vận hành (từ giao dịch đầu tới nay)
  simpleROIAnnual: number | null;  // ROI năm đơn giản = (cashflow / vốn) × (12 / tháng)
  irrEstimate: number | null;     // XIRR ước tính trên dòng vốn + dòng tiền có ngày
};

export function calcItemSummary(
  txs: Transaction[],
  latestPrice: string | null,
  item?: AssetItemWithPrice,
): ItemSummary {
  const v = valueItem({ txs, snapshotPrice: latestPrice });

  let totalCashflowReceived = 0;
  let firstTxDate: Date | null = null;
  // Cashflow events cho XIRR: dòng vốn ra (âm), dòng tiền thu (dương)
  const cfEvents: { date: Date; amount: number }[] = [];
  for (const t of txs) {
    const amount = Number(t.qty ?? 0) * Number(t.price ?? 0);
    const d = new Date(t.date);
    if (!firstTxDate || d < firstTxDate) firstTxDate = d;
    if (t.type === "escrow") {
      cfEvents.push({ date: d, amount: -amount }); // dòng vốn ra
    } else if (t.type === "interest" || t.type === "dividend" || t.type === "rental_income") {
      totalCashflowReceived += amount;
      cfEvents.push({ date: d, amount }); // dòng tiền thu
    }
  }
  const now = new Date();
  const baseDate = firstTxDate ?? now;
  const monthsHeld = Math.max(
    0,
    Math.round(((now.getTime() - baseDate.getTime()) / (30.44 * 24 * 3600 * 1000)) * 10) / 10,
  );
  // ROI năm đơn giản: (dòng tiền / vốn) × (12 / tháng vận hành)
  const simpleROIAnnual =
    v.costBasis > 0 && totalCashflowReceived > 0 && monthsHeld > 0
      ? (totalCashflowReceived / v.costBasis) * (12 / monthsHeld) * 100
      : null;
  // IRR chỉ tính cho cashflow mode (cần ≥2 cf events và có cả dòng vốn + dòng thu)
  let irrEstimate: number | null = null;
  if (item?.valuationMode === "cashflow" && cfEvents.length >= 2) {
    irrEstimate = computeXIRR(cfEvents);
  }
  return {
    ...v,
    totalCost: v.costBasis,
    currentPrice: v.price,
    currentValue: v.value,
    totalPnl: v.pnl,
    totalCashflowReceived, monthsHeld, simpleROIAnnual, irrEstimate,
  };
}
