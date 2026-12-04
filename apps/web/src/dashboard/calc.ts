// Hàm thuần + hằng định dạng của trang Tổng quan (tách từ Dashboard.tsx).
import type { AssetItemWithPrice, Transaction } from "../api";

// B3-N45 L4: nhãn band GRI lấy MỘT NGUỒN từ packages/shared (griBand theo
// plan 4.2 — An toàn/Cảnh giác/Nguy cơ cao/Khủng hoảng).
// MÀU band: dùng chung `../gri-band` (một nguồn duy nhất cho cả web —
// GriPage + GriCard + chuông), KHÔNG hardcode thêm ở đây nữa.
export { BAND_STYLE, bandBadge, bandText } from "../gri-band";

export const FORMAT_NUM = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });

export const FORMAT_VND = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

// Tính giá trị ước tính của 1 item từ transactions:
// buy/deposit → cộng qty*price; sell/withdraw → trừ; revaluation → ghi đè giá trị (qty*price).
// Nếu không có snapshot, hiển thị nhãn "chưa định giá tự động".
export function itemValueFromTx(txs: Transaction[]): number {
  let value = 0;
  for (const t of txs) {
    const qty = Number(t.qty ?? "0");
    const price = Number(t.price ?? "0");
    if (t.type === "revaluation") {
      value = qty * price; // ghi đè
    } else if (t.type === "buy" || t.type === "deposit" || t.type === "interest" || t.type === "dividend" || t.type === "rental_income") {
      value += qty * price - Number(t.fee ?? "0");
    } else if (t.type === "sell" || t.type === "withdraw" || t.type === "fee") {
      value -= qty * price + Number(t.fee ?? "0");
    }
  }
  return value;
}

// Tổng số lượng đang giữ từ transactions (buy/deposit/... +, sell/withdraw/fee -).
// Dùng để nhân với latestPrice khi có price snapshot (B2-N08).
export function qtyHeldFromTx(txs: Transaction[]): number {
  let qty = 0;
  for (const t of txs) {
    const n = Number(t.qty ?? "0");
    if (t.type === "buy" || t.type === "deposit" || t.type === "interest" || t.type === "dividend" || t.type === "rental_income") {
      qty += n;
    } else if (t.type === "sell" || t.type === "withdraw" || t.type === "fee") {
      qty -= n;
    }
    // revaluation không đổi qty.
  }
  return qty;
}

export type ItemValuation = {
  item: AssetItemWithPrice;
  value: number;
  lastTx?: Transaction;
  autoValued: boolean;
};

// ── G4: Quỹ dự phòng 6 tháng (B3-N18) ────────────────────────
// Chi tiêu TB 3 tháng = SUM(withdraw + fee) trong 90 ngày qua ÷ 3 —
// KHÔNG tính buy (đầu tư không phải chi tiêu), KHÔNG tính lãi/cổ tức
// (chỉ dòng tiền ra thật). Số dư thanh khoản = value items class cash.
export function emergencyFundMonths(
  monthlySpend: number,
  liquidityBalance: number,
): number {
  if (monthlySpend <= 0) return Infinity;
  return liquidityBalance / monthlySpend;
}

/**
 * Lớp cho vòng "quỹ dự phòng" — TRUNG TÍNH.
 *
 * Trước đây: emerald = đủ, amber = trung bình, rose = thiếu → màu đỏ/xanh ám
 * chỉ "tốt/xấu". Nay mức độ nói bằng ĐỘ ĐẬM + nhãn chữ (luôn hiện cạnh),
 * màu chỉ dùng token caution (amber) cho mức thiếu.
 */
export function fundRingClass(months: number): {
  ring: string;
  text: string;
  label: string;
} {
  if (months >= 6) {
    return {
      ring: "text-ink-muted",
      text: "text-ink",
      label: "Đủ nguyên tắc 6 tháng",
    };
  }
  if (months >= 3) {
    return {
      ring: "text-caution",
      text: "text-caution",
      label: "Trung bình — nên tích thêm lên 6 tháng",
    };
  }
  return {
    ring: "text-caution",
    text: "text-caution font-bold",
    label: "Thiếu — dưới 3 tháng chi tiêu",
  };
}
