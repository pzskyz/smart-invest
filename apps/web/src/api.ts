// Client API đơn giản cho Module A — dùng fetch, baseURL từ env hoặc mặc định port 3001.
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

export const api = {
  listAssetClasses: () => http<AssetClass[]>(`${API_BASE_URL}/api/asset-classes`),

  listAssetGroups: (userId: string) =>
    http<AssetGroup[]>(`${API_BASE_URL}/api/asset-groups?userId=${encodeURIComponent(userId)}`),

  createAssetGroup: (userId: string, name: string) =>
    http<AssetGroup>(`${API_BASE_URL}/api/asset-groups`, {
      method: "POST",
      body: JSON.stringify({ userId, name }),
    }),

  listAssetItems: (groupId: number) =>
    http<AssetItemWithPrice[]>(`${API_BASE_URL}/api/asset-items?groupId=${groupId}`),

  // Lấy tất cả item của user 1 lần, kèm latestPrice (endpoint B2-N07).
  listAssetItemsByUser: (userId: string) =>
    http<AssetItemWithPrice[]>(
      `${API_BASE_URL}/api/asset-items?userId=${encodeURIComponent(userId)}`,
    ),

  createAssetItem: (input: {
    groupId: number;
    assetClassCode: string;
    name: string;
    currency?: string;
    unit?: string;
    valuationMode?: "auto" | "manual" | "cashflow";
    meta?: Record<string, unknown>;
  }) =>
    http<AssetItem>(`${API_BASE_URL}/api/asset-items`, {
      method: "POST",
      body: JSON.stringify(input),
    }),

  // Tạo item + giao dịch mua trong 1 bước (cho nhập nhanh cổ phiếu)
  createItemQuick: (input: {
    groupId: number;
    assetClassCode: string;
    name: string;
    currency?: string;
    unit?: string;
    valuationMode?: "auto" | "manual" | "cashflow";
    meta?: Record<string, unknown>;
    qty?: string;
    price?: string;
    date?: string;
  }) =>
    http<AssetItem>(`${API_BASE_URL}/api/asset-items/quick`, {
      method: "POST",
      body: JSON.stringify(input),
    }),

  updateAssetItem: (
    id: number,
    patch: Partial<Pick<AssetItem, "name" | "currency" | "unit" | "valuationMode">> & {
      meta?: Record<string, unknown>;
    },
  ) =>
    http<AssetItem>(`${API_BASE_URL}/api/asset-items/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),

  deleteAssetItem: (id: number) =>
    http<void>(`${API_BASE_URL}/api/asset-items/${id}`, { method: "DELETE" }),

  deleteAssetGroup: (id: number) =>
    http<void>(`${API_BASE_URL}/api/asset-groups/${id}`, { method: "DELETE" }),

  listTransactions: (itemId: number) =>
    http<Transaction[]>(`${API_BASE_URL}/api/asset-items/${itemId}/transactions`),

  createTransaction: (itemId: number, input: {
    type: string;
    qty?: string;
    price?: string;
    date?: string;
    note?: string;
  }) =>
    http<Transaction>(`${API_BASE_URL}/api/asset-items/${itemId}/transactions`, {
      method: "POST",
      body: JSON.stringify(input),
    }),

  updateTransaction: (id: number, patch: {
    type?: string;
    qty?: string;
    price?: string;
    date?: string;
    note?: string | null;
  }) =>
    http<Transaction>(`${API_BASE_URL}/api/transactions/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),

  deleteTransaction: (id: number) =>
    http<void>(`${API_BASE_URL}/api/transactions/${id}`, { method: "DELETE" }),

  // Lấy giá hiện tại từ FireAnt + lưu snapshot (giá thật)
  fetchQuote: (symbol: string) =>
    http<{ symbol: string; price: string; snapshot: unknown }>(
      `${API_BASE_URL}/api/quote/${encodeURIComponent(symbol)}`,
    ),

  // B3-N09: Model Lab — chạy backtest
  runBacktest: async (models: Array<{
    label: string;
    allocations: Array<{ assetClass: string; weight: number }>;
    assetMap: Record<string, string>;
    period: { startDate: string; endDate: string };
    rebalance: { frequency: string };
    fees: { rate: number };
    initialCapital: number;
    benchmarkTicker: string;
  }>) => {
    const res = await fetch(`${API_BASE_URL}/api/backtest/run`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ models }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
      throw new Error(err.error || `HTTP ${res.status}`);
    }
    return res.json();
  },
};

// ── GRI hiện tại (B2-N14, contract GET /api/gri/current — B3-N12 làm song song) ──

export type GriCurrent = {
  value: number | null;
  ts: string | null;
  /** B3-N43 L2: nhãn độ tươi từ /api/gri/current (optional — contract cũ không có) */
  date?: string;
  stale?: boolean;
  staleDays?: number;
  stalePillars?: string[];
  /** B3-N44 L3: cấu hình model đang chạy (nhãn UI lấy từ đây) */
  model?: { label: string; f1: number; f1Source: string };
};

/**
 * Lấy GRI hiện tại. Normalize phòng shape endpoint đổi: chấp nhận
 * `{gri, ts}` / `{gri, timestamp}` / `{value, ...}` / lồng `{current: {...}}`.
 * Giá trị thiếu, không phải số, hay endpoint lỗi → trả {value: null} —
 * Dashboard hiển thị "chưa có dữ liệu" thay vì crash.
 */
export async function fetchGriCurrent(): Promise<GriCurrent> {
  try {
    // Route /api/gri/current cần Bearer (401 nếu thiếu) — trước đây gọi trần nên Dashboard luôn không có GRI.
    const res = await fetch(`${API_BASE_URL}/api/gri/current`, { headers: getAuthHeaders() });
    if (!res.ok) return { value: null, ts: null };
    const body = (await res.json()) as Record<string, unknown>;
    const nested = body.current as Record<string, unknown> | undefined;
    const raw = body.gri ?? body.value ?? nested?.gri;
    const rawTs = body.ts ?? body.timestamp ?? nested?.ts;
    const value = typeof raw === "number" && Number.isFinite(raw) ? raw : null;
    // B3-N43 L2: pass-through nhãn độ tươi (stale/staleDays/stalePillars/date)
    const rawDate = body.date ?? nested?.date;
    const rawStale = body.stale;
    const rawStaleDays = body.staleDays;
    const rawPillars = body.stalePillars;
    const rawModel = body.model as
      | { label: string; f1: number; f1Source: string }
      | undefined;
    return {
      value,
      ts: typeof rawTs === "string" ? rawTs : null,
      ...(typeof rawDate === "string" ? { date: rawDate } : {}),
      ...(rawStale === true ? { stale: true } : {}),
      ...(typeof rawStaleDays === "number" ? { staleDays: rawStaleDays } : {}),
      ...(Array.isArray(rawPillars) ? { stalePillars: rawPillars as string[] } : {}),
      ...(rawModel && typeof rawModel.f1 === "number" ? { model: rawModel } : {}),
    };
  } catch {
    return { value: null, ts: null };
  }
}
