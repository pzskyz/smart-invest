/**
 * si-assets-1 (D1) — nhóm tài sản ĐỊNH SẴN.
 *
 * Người dùng KHÔNG tự tạo/đổi tên nhóm. Mỗi loại tài sản (asset_class) có đúng
 * một nhóm mặc định; tài sản mới tự rơi vào nhóm theo loại. Nhóm tự tạo từ trước
 * (không gắn loại) giữ nguyên dữ liệu và hiển thị ở cuối dưới tên "Nhóm cũ".
 *
 * Thứ tự trong mảng = thứ tự hiển thị. Danh sách này là nguồn duy nhất cho cả
 * API (tạo nhóm) lẫn web (tiêu đề nhóm) — KHÔNG nhân bản danh sách ở nơi khác.
 */

export interface PresetAssetGroup {
  /** Mã asset_class mà nhóm này phục vụ (trùng `asset_class.code`). */
  classCode: string;
  /** Tên hiển thị của nhóm (tiếng Việt). */
  name: string;
  /** Nhóm gom từ nhiều loại (hiển thị gọn hơn) — dùng để ghi chú, không bắt buộc. */
  note?: string;
}

/**
 * Bộ nhóm định sẵn — 1:1 với 10 loại tài sản trong `asset_class`.
 *
 * Ghi chú (đề xuất gom bớt khi hiển thị — theo D1 của plan): nếu 10 nhóm làm
 * trang dài, gom "Bảo hiểm" + "Phương tiện" + "Khoản cho vay" vào "Khác" (giữ
 * `classCode` riêng trong `meta` của item để không mất phân loại). Hiện chưa gom
 * để dữ liệu cũ và logic tính toán giữ nguyên 1:1.
 */
export const PRESET_ASSET_GROUPS: readonly PresetAssetGroup[] = [
  { classCode: "cash", name: "Tiền gửi & tiết kiệm" },
  { classCode: "gold", name: "Vàng" },
  { classCode: "securities", name: "Chứng khoán (cổ phiếu/quỹ/ETF)" },
  { classCode: "crypto", name: "Crypto" },
  { classCode: "real_estate", name: "Bất động sản" },
  { classCode: "insurance", name: "Bảo hiểm" },
  { classCode: "loan_receivable", name: "Khoản cho vay" },
  { classCode: "debt", name: "Nợ" },
  { classCode: "vehicle", name: "Phương tiện" },
  { classCode: "other", name: "Khác" },
];

/** Tên nhóm hiển thị cho nhóm tự tạo từ trước (không gắn loại tài sản). */
export const LEGACY_GROUP_NAME = "Nhóm cũ";
