// API client — phần lõi: baseURL, token, kiểu dữ liệu, http(), privacyApi.
// Tách từ api.ts ở si-ui-5 để mọi tệp ≤ 250 dòng.
// KHÔNG thêm thư viện state management (useState/useEffect đủ cho MVP).

// Mặc định RỖNG = gọi cùng origin (/api/...) — Vite dev/preview proxy sang backend 127.0.0.1:3001, trình duyệt
// không bao giờ gọi thẳng backend (chạy được qua tunnel/tên miền). Chỉ đặt VITE_API_BASE_URL khi cần trỏ origin khác.
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "";

// ── Auth token (B2-N16) — localStorage si_token/si_user ─────────
// http() tự gắn Bearer; 401 → xoá token (token hết hạn/không hợp lệ).

export interface StoredUser {
  userId: string;
  username: string;
}

export function getToken(): string | null {
  return localStorage.getItem("si_token");
}

export function getStoredUser(): StoredUser | null {
  const raw = localStorage.getItem("si_user");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredUser;
  } catch {
    return null;
  }
}

export function clearAuth(): void {
  localStorage.removeItem("si_token");
  localStorage.removeItem("si_user");
}

/** Header Bearer cho fetch gọi trực tiếp (ModelLab/GoalPlanner/GriPage). */
export function getAuthHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export type AssetClass = {
  id: number;
  code: string;
  name: string;
  sortOrder: number;
};

export type AssetGroup = {
  id: number;
  userId: string;
  name: string;
  /** si-assets-1 (D1): mã loại tài sản của nhóm định sẵn; null = nhóm tự tạo từ trước ("Nhóm cũ"). */
  classCode: string | null;
  createdAt: string;
};

export type AssetItem = {
  id: number;
  classId: number;
  groupId: number;
  name: string;
  currency: string;
  unit?: string | null;
  valuationMode: "auto" | "manual" | "cashflow";
  meta: Record<string, unknown> | null;
  createdAt: string;
};

// Item kèm group/class + latestPrice từ endpoint B2-N07 (GET ?userId=).
// latestPrice = price_snapshot gần nhất theo symbol trong meta (null nếu chưa có).
export type AssetItemWithPrice = AssetItem & {
  groupName: string;
  assetClassCode: string;
  assetClassName: string;
  latestPrice: string | null;
  /** si-assets-3 (D3): nguồn + ngày dữ liệu của giá snapshot (vd "coingecko×usdvnd@2026-12-03"). */
  latestPriceSource?: string | null;
  /** Thời điểm của giá snapshot (ISO). */
  latestPriceAt?: string | null;
};

export type Transaction = {
  id: number;
  itemId: number;
  type: string;
  qty: string | null;
  price: string | null;
  fee: string;
  date: string;
  note: string | null;
};

/** A7 — Dữ liệu của TÔI: nhật ký, xuất JSON, xoá tài khoản. */
export const privacyApi = {
  auditLog: (cursor?: number | null) =>
    http<import("@smart-invest/shared").AuditLogResponse>(
      `${API_BASE_URL}/api/me/audit?limit=50${cursor ? `&cursor=${cursor}` : ""}`,
    ),
  /** Tải file JSON (Bearer) → Blob + tên file từ Content-Disposition. */
  exportData: async (): Promise<{ blob: Blob; filename: string }> => {
    const res = await fetch(`${API_BASE_URL}/api/me/export`, { headers: getAuthHeaders() });
    if (!res.ok) {
      if (res.status === 401) clearAuth();
      throw new HttpError(`HTTP ${res.status}`, res.status);
    }
    const cd = res.headers.get("content-disposition") ?? "";
    const m = /filename="([^"]+)"/.exec(cd);
    return { blob: await res.blob(), filename: m?.[1] ?? "smart-invest-export.json" };
  },
  /** Xoá tài khoản + toàn bộ dữ liệu — phải gõ lại mật khẩu. */
  deleteAccount: (password: string) =>
    http<{ deleted: boolean }>(`${API_BASE_URL}/api/me`, { method: "DELETE", body: JSON.stringify({ password }) }),
  /**
   * Đổi mật khẩu (POST /api/me/password).
   * Mật khẩu KHÔNG bao giờ lưu ở localStorage hay state sau khi gửi.
   */
  changePassword: (currentPassword: string, newPassword: string) =>
    http<{ changed: boolean }>(`${API_BASE_URL}/api/me/password`, {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
};

/** Lỗi HTTP có mã trạng thái — để trang phân biệt 404 (chưa có hồ sơ) với lỗi khác. */
export class HttpError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

export async function http<T>(url: string, init?: RequestInit): Promise<T> {
  // Chỉ gửi Content-Type: application/json khi có body (POST/PATCH).
  // DELETE không có body → KHÔNG gửi header, tránh Fastify reject "body cannot be empty".
  // Dùng Headers (tên không phân biệt hoa/thường): caller truyền "content-type"/"authorization"
  // viết thường sẽ GHI ĐÈ chứ không nhân đôi — trước đây fetch gộp thành "application/json,
  // application/json" → Fastify 415 (lỗi POST /api/weekly-digest).
  const headers = new Headers(getAuthHeaders()); // B2-N16: Bearer tự gắn
  if (init?.body) headers.set("Content-Type", "application/json");
  if (init?.headers) new Headers(init.headers).forEach((v, k) => headers.set(k, v));

  const res = await fetch(url, { ...init, headers });
  if (res.status === 204) return undefined as T;
  const body = (await res.json()) as T;
  if (!res.ok) {
    // 401 → token hết hạn/không hợp lệ → xoá để App guard quay về login
    if (res.status === 401) clearAuth();
    const err = body as { error?: string };
    throw new HttpError(err.error ?? `HTTP ${res.status}`, res.status);
  }
  return body;
}
