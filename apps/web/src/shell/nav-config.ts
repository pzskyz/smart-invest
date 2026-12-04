import { ROUTES } from "../routes";

/**
 * Cấu hình nhóm điều hướng — nguồn DUY NHẤT cho SideNav.
 * Nhãn trang lấy từ `ROUTES` (bảng route duy nhất) nên không lệch nhau.
 */
export interface NavGroup {
  /** Khoá nhóm — dùng cho test + key React. */
  id: string;
  /** Tên nhóm hiển thị. */
  label: string;
  /** id route thuộc nhóm (theo thứ tự hiển thị). */
  routeIds: readonly string[];
}

export const NAV_GROUPS: readonly NavGroup[] = [
  { id: "tong-quan", label: "Tổng quan", routeIds: ["dashboard"] },
  { id: "tai-san", label: "Tài sản", routeIds: ["assets", "import", "my-allocation", "xray", "tax"] },
  { id: "ho-so-muc-tieu", label: "Hồ sơ & mục tiêu", routeIds: ["profile", "goal-planner", "channels"] },
  { id: "co-phieu", label: "Cổ phiếu", routeIds: ["stock-screen", "watchlist"] },
  { id: "thi-truong-mo-hinh", label: "Thị trường & mô hình", routeIds: ["gri", "model-lab"] },
  { id: "tai-khoan", label: "Tài khoản", routeIds: ["privacy"] },
];

/** Route id → nhãn, lấy từ ROUTES. */
export function routeLabel(id: string): string {
  return ROUTES.find((r) => r.id === id)?.label ?? id;
}

/**
 * Mọi route hiển thị trên nav phải thuộc đúng một nhóm.
 * Dùng trong test để bắt route mới bị quên.
 */
export function navRouteIds(): string[] {
  return NAV_GROUPS.flatMap((g) => [...g.routeIds]);
}
