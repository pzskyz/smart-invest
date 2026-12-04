import type { GriBandId } from "@smart-invest/shared";

/**
 * MÀU BAND GRI — MỘT NGUỒN DUY NHẤT cho toàn bộ web.
 *
 * Trước đây band có 2 bảng màu (packages/shared `textClass` cho nền sáng +
 * dashboard/calc.ts `DARK_TEXT`/`DARK_BADGE` cho nền tối) → lệch nhau và
 * dùng xanh/đỏ để ám chỉ "tốt/xấu".
 *
 * Nay: MÀU TRUNG TÍNH — mức nghiêm trọng nói bằng ĐỘ ĐẬM (và nền caution
 * cho 2 band cao nhất); nhãn chữ của band luôn hiện cạnh màu nên màu không
 * bao giờ là thông tin duy nhất.
 *
 * Dùng ở: GriPage, dashboard/GriCard (qua dashboard/calc.ts), chuông thông báo.
 */
export interface BandStyle {
  /** Lớp chữ cho số lớn / nhãn band. */
  text: string;
  /** Lớp cho badge band. */
  badge: string;
  /** Lớp cho thanh màu (sparkline / thanh phân bổ). */
  bar: string;
}

export const BAND_STYLE: Record<GriBandId, BandStyle> = {
  an_toan: {
    text: "text-ink",
    badge: "bg-raised text-ink",
    bar: "bg-ink-subtle",
  },
  canh_giac: {
    text: "text-ink font-medium",
    badge: "bg-raised text-ink",
    bar: "bg-ink-subtle",
  },
  nguy_co_cao: {
    text: "text-caution",
    badge: "bg-caution-panel text-caution",
    bar: "bg-caution",
  },
  khung_hoang: {
    text: "text-caution font-bold",
    badge: "bg-caution-panel text-caution font-bold",
    bar: "bg-caution",
  },
};

/** Lớp chữ của band theo id (fallback an toàn). */
export function bandText(id: string): string {
  return BAND_STYLE[id as GriBandId]?.text ?? BAND_STYLE.an_toan.text;
}

/** Lớp badge của band theo id (fallback an toàn). */
export function bandBadge(id: string): string {
  return BAND_STYLE[id as GriBandId]?.badge ?? BAND_STYLE.an_toan.badge;
}
