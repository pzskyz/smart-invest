/**
 * si-assets-2 (D4) — MỘT NGUỒN SỐ cho "số lượng × đơn giá" của một tài sản.
 *
 * Trước đây mỗi nơi tự tính một kiểu: trang Tài sản (itemSummary), Tổng quan
 * (dashboard/calc) và định giá thị trường của API (computeMarketValuation). Cùng
 * một khoản tài sản có thể ra 2–3 con số khác nhau. Module này là hàm thuần duy
 * nhất dùng chung cho cả API lẫn web.
 *
 * ĐỊNH NGHĨA (khớp đúng hành vi hiện có của computeMarketValuation):
 *  - qtyHeld     = Σ(buy, deposit) − Σ(sell, withdraw)
 *  - netInvested = Σ(buy, deposit: qty×price) − Σ(sell, withdraw: qty×price)   ("vốn đã bỏ vào")
 *  - costBasis   = giá vốn bình quân gia quyền của phần ĐANG GIỮ (+ vốn góp escrow)
 *  - value       = theo căn cứ, ưu tiên:
 *      1. price_snapshot — có giá snapshot + đang giữ > 0: qtyHeld × giá snapshot
 *      2. revaluation    — có giao dịch "Định giá lại": giá trị lần định giá gần nhất
 *                          + dòng mua/bán/nạp/rút SAU mốc đó
 *      3. net_invested   — chưa có giá: tạm tính theo vốn đã bỏ vào
 *  - pnl         = value − costBasis, CHỈ khi có giá (căn cứ 1 hoặc 2); chưa có giá → null
 *  - Phí giao dịch (fee) KHÔNG cộng vào giá trị — nhất quán với API.
 *
 * Hàm không làm tròn, không quy đổi tiền tệ, không đọc DB — người gọi tự quy đổi.
 */

export type ValuationBasis = "price_snapshot" | "revaluation" | "net_invested";

/** Giá snapshot cũ hơn mức này (ngày) thì coi là cũ — dùng chung cho API và web. */
export const SNAPSHOT_STALE_DAYS = 7;

export interface ValuationTx {
  type: string;
  qty: string | number | null;
  price: string | number | null;
  date: string | Date;
}

export interface ItemValuationInput {
  /** Giao dịch của tài sản — hàm tự sắp theo ngày tăng dần (thứ tự ổn định). */
  txs: readonly ValuationTx[];
  /** Giá snapshot gần nhất (price_snapshot theo mã) — null/undefined nếu chưa có. */
  snapshotPrice?: string | number | null;
  /** Thời điểm của giá snapshot (tuỳ chọn) — thiếu thì asOf = null, căn cứ vẫn là snapshot. */
  snapshotAt?: string | Date | null;
}

export interface ItemValuation {
  /** Số lượng đang giữ. */
  qtyHeld: number;
  /** Vốn đã bỏ vào ròng (mua/nạp − bán/rút). */
  netInvested: number;
  /** Giá vốn của phần đang giữ (bình quân gia quyền) + vốn góp escrow. */
  costBasis: number;
  /** Tổng vốn góp (giao dịch loại escrow) — tách riêng để tính giá vốn mỗi đơn vị. */
  escrow: number;
  /** Giá vốn bình quân mỗi đơn vị = (costBasis − escrow) / qtyHeld; 0 nếu không giữ. */
  avgCost: number;
  basis: ValuationBasis;
  /** Giá đơn vị dùng để định giá (snapshot, hoặc suy ra từ lần định giá lại); null nếu chưa có giá. */
  price: number | null;
  /** Giá trị ước tính theo căn cứ. */
  value: number;
  /** Ngày của căn cứ (snapshot / định giá lại); null nếu theo vốn. */
  asOf: Date | null;
  /** Lãi/lỗ so với giá vốn (chưa thực hiện) — null khi chưa có giá hiện tại. */
  pnl: number | null;
  /** % lãi/lỗ so với giá vốn — null khi chưa có giá hoặc giá vốn ≤ 0. */
  pnlPct: number | null;
}

const ADD_TYPES = new Set(["buy", "deposit"]);
const SUB_TYPES = new Set(["sell", "withdraw"]);

function num(v: string | number | null | undefined): number {
  const n = typeof v === "number" ? v : Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function toDate(v: string | Date): Date {
  return v instanceof Date ? v : new Date(v);
}

/** Định giá 1 tài sản từ lịch sử giao dịch (+ giá snapshot nếu có). Hàm thuần. */
export function valueItem(input: ItemValuationInput): ItemValuation {
  const txs = [...input.txs].sort((a, b) => toDate(a.date).getTime() - toDate(b.date).getTime());

  let qtyHeld = 0;
  let netInvested = 0;
  let costBasis = 0;
  let escrow = 0;
  let sinceReval = 0;
  let lastReval: { value: number; price: number; date: Date } | null = null;

  for (const t of txs) {
    const qty = num(t.qty);
    const price = num(t.price);
    const amount = qty * price;
    if (ADD_TYPES.has(t.type)) {
      qtyHeld += qty;
      netInvested += amount;
      costBasis += amount;
      sinceReval += amount;
    } else if (SUB_TYPES.has(t.type)) {
      // Bán bớt: trừ vốn theo giá vốn bình quân hiện tại (không trừ theo giá bán).
      if (qtyHeld > 0) {
        const sold = Math.min(qty, qtyHeld);
        costBasis = sold >= qtyHeld ? 0 : costBasis - (costBasis / qtyHeld) * sold;
      }
      qtyHeld -= qty;
      netInvested -= amount;
      sinceReval -= amount;
    } else if (t.type === "revaluation") {
      lastReval = { value: amount, price, date: toDate(t.date) };
      sinceReval = 0;
    } else if (t.type === "escrow") {
      escrow += amount;
      costBasis += amount;
    }
  }

  const snapPrice = input.snapshotPrice === null || input.snapshotPrice === undefined ? null : num(input.snapshotPrice);
  const snapAt = input.snapshotAt === null || input.snapshotAt === undefined ? null : toDate(input.snapshotAt);

  let basis: ValuationBasis;
  let value: number;
  let price: number | null = null;
  let asOf: Date | null = null;
  if (snapPrice !== null && snapPrice > 0 && qtyHeld > 0) {
    basis = "price_snapshot";
    price = snapPrice;
    value = qtyHeld * snapPrice;
    asOf = snapAt;
  } else if (lastReval) {
    basis = "revaluation";
    value = lastReval.value + sinceReval;
    asOf = lastReval.date;
    const implied = qtyHeld > 0 ? value / qtyHeld : lastReval.price;
    price = implied > 0 ? implied : null;
  } else {
    basis = "net_invested";
    value = netInvested;
  }

  const avgCost = qtyHeld > 0 ? (costBasis - escrow) / qtyHeld : 0;
  const pnl = basis === "net_invested" ? null : value - costBasis;
  const pnlPct = pnl !== null && costBasis > 0 ? (pnl / costBasis) * 100 : null;

  return { qtyHeld, netInvested, costBasis, escrow, avgCost, basis, price, value, asOf, pnl, pnlPct };
}
