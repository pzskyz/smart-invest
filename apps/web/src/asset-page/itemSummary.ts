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

// Tính toán tổng quan cho item từ danh sách giao dịch
export type ItemSummary = {
  qtyHeld: number;        // số lượng đang giữ (buy - sell)
  avgCost: number;        // giá vốn trung bình mỗi đơn vị
  totalCost: number;      // vốn của phần đang giữ (giá vốn bình quân; bán bớt trừ theo giá vốn TB) + escrow
  currentPrice: number | null;  // giá hiện tại (latestPrice nếu có)
  currentValue: number | null;  // giá trị hiện tại = qtyHeld × currentPrice
  totalPnl: number | null;      // lãi/lỗ = currentValue - totalCost
  pnlPct: number | null;        // % lãi/lỗ
  // ── Cashflow-mode fields (cho tài sản dòng tiền: cho thuê, cho vay, điện mặt trời...)
  totalCashflowReceived: number;  // tổng dòng tiền đã thu (interest+dividend+rental_income)
  monthsHeld: number;             // số tháng đã vận hành (từ giao dịch đầu tới nay)
  simpleROIAnnual: number | null;  // ROI năm đơn giản = (cashflow / vốn) × (12 / tháng)
  irrEstimate: number | null;     // XIRR ước tính trên dòng vốn + dòng tiền dated
};

export function calcItemSummary(
  txs: Transaction[],
  latestPrice: string | null,
  item?: AssetItemWithPrice,
): ItemSummary {
  let qtyHeld = 0;
  let totalCost = 0;
  let totalCashflowReceived = 0;
  let firstTxDate: Date | null = null;
  let lastTxDate: Date | null = null;
  // Cashflow events cho XIRR: dòng vốn ra (âm), dòng tiền thu (dương)
  const cfEvents: { date: Date; amount: number }[] = [];
  for (const t of txs) {
    const qty = Number(t.qty ?? 0);
    const price = Number(t.price ?? 0);
    const amount = qty * price; // có thể 0 cho tx chỉ note
    const d = new Date(t.date);
    if (!firstTxDate || d < firstTxDate) firstTxDate = d;
    if (!lastTxDate || d > lastTxDate) lastTxDate = d;
    if (t.type === "buy" || t.type === "deposit") {
      qtyHeld += qty;
      totalCost += amount;
    } else if (t.type === "escrow") {
      // Vốn góp cho tài sản dòng tiền: không tính qty, chỉ tính vốn
      totalCost += amount;
      cfEvents.push({ date: d, amount: -amount }); // dòng vốn ra
    } else if (t.type === "sell" || t.type === "withdraw") {
      // Giá vốn bình quân: bán/rút trừ vốn theo giá vốn TB hiện tại (trước đây vốn không giảm
      // → giá vốn TB và lãi/lỗ sai sau khi bán bớt)
      // Khoản không có số lượng (vd vốn góp escrow của tài sản dòng tiền) giữ nguyên vốn.
      if (qtyHeld > 0) {
        const sold = Math.min(qty, qtyHeld);
        totalCost = sold >= qtyHeld ? 0 : totalCost - (totalCost / qtyHeld) * sold;
      }
      qtyHeld -= qty;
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
    totalCost > 0 && totalCashflowReceived > 0 && monthsHeld > 0
      ? (totalCashflowReceived / totalCost) * (12 / monthsHeld) * 100
      : null;
  // IRR chỉ tính cho cashflow mode (cần ≥2 cf events và có cả dòng vốn + dòng thu)
  let irrEstimate: number | null = null;
  if (item?.valuationMode === "cashflow" && cfEvents.length >= 2) {
    irrEstimate = computeXIRR(cfEvents);
  }
  const avgCost = qtyHeld > 0 ? totalCost / qtyHeld : 0;
  const currentPrice = latestPrice ? Number(latestPrice) : null;
  const currentValue = currentPrice !== null ? qtyHeld * currentPrice : null;
  const totalPnl = currentValue !== null ? currentValue - totalCost : null;
  const pnlPct = totalCost > 0 && totalPnl !== null ? (totalPnl / totalCost) * 100 : null;
  return {
    qtyHeld, avgCost, totalCost, currentPrice, currentValue, totalPnl, pnlPct,
    totalCashflowReceived, monthsHeld, simpleROIAnnual, irrEstimate,
  };
}
