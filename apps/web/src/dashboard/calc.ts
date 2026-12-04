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

// si-assets-2 (D4): giá trị mỗi tài sản lấy từ `valueItem` (packages/shared) — CÙNG NGUỒN SỐ
// với trang Tài sản và định giá thị trường của API. Trước đây trang này tự tính
// (itemValueFromTx/qtyHeldFromTx) nên cùng một khoản có thể lệch số với API.
export { valueItem } from "@smart-invest/shared";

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
 * Trước đây mỗi mức dùng một màu khác nhau để ám chỉ "tốt/xấu". Nay mức
 * độ nói bằng ĐỘ ĐẬM + nhãn chữ (luôn hiện cạnh), màu chỉ dùng token
 * caution (amber) cho mức thiếu.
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
