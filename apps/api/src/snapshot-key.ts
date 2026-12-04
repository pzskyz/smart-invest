/**
 * si-assets-3 (D3) — khoá tra cứu `price_snapshot` theo loại tài sản.
 *
 * Trước đây chỉ có mã chứng khoán (`meta.symbol`). Nay:
 *  - chứng khoán / crypto: mã (VCB, BTC…)
 *  - vàng: không cần mã — khoá tổng hợp theo tiền tệ + đơn vị (GOLD_VND_CHI, GOLD_USD_LUONG…)
 *  - loại khác: không có khoá (nhập tay / định giá lại)
 *
 * Hàm thuần, KHÔNG phụ thuộc DB — dùng chung cho route làm mới giá, định giá thị trường
 * và danh sách tài sản (repo) để ba nơi không lệch nhau.
 */

export const TROY_OUNCE_GRAMS = 31.1034768;
/** 1 chỉ vàng = 3,75 g; 1 lượng = 10 chỉ = 37,5 g. */
export const GOLD_UNIT_GRAMS = { CHI: 3.75, LUONG: 37.5, GRAM: 1 } as const;
export type GoldUnitCode = keyof typeof GOLD_UNIT_GRAMS;

/** Chuẩn hoá đơn vị vàng người dùng gõ ("chỉ", "lượng", "gram"…) → mã đơn vị. Mặc định: chỉ. */
export function goldUnitCode(unit?: string | null): GoldUnitCode {
  const u = (unit ?? "").trim().toLowerCase();
  if (u === "lượng" || u === "luong") return "LUONG";
  if (u === "gram" || u === "gam" || u === "g") return "GRAM";
  return "CHI";
}

export interface SnapshotKeyInput {
  symbol?: string | null;
  classCode: string;
  currency?: string | null;
  unit?: string | null;
}

/** Khoá snapshot của 1 tài sản; null = loại này không định giá tự động. */
export function snapshotKeyFor(input: SnapshotKeyInput): string | null {
  if (input.classCode === "gold") {
    const cur = (input.currency ?? "").trim().toUpperCase() === "USD" ? "USD" : "VND";
    return `GOLD_${cur}_${goldUnitCode(input.unit)}`;
  }
  if (input.classCode === "securities" || input.classCode === "crypto") {
    const sym = (input.symbol ?? "").trim().toUpperCase();
    return sym.length > 0 ? sym : null;
  }
  return null;
}
