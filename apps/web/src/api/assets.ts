// API client — nhóm endpoint tài sản/giao dịch/giá (Module A).
// Tách từ api.ts ở si-ui-5 để mọi tệp ≤ 250 dòng.

import type { InvestmentProductsResponse } from "@smart-invest/shared";
import { API_BASE_URL, http, type AssetClass, type AssetGroup, type AssetItem, type AssetItemWithPrice, type Transaction } from "./core.js";

export const api = {
  listAssetClasses: () => http<AssetClass[]>(`${API_BASE_URL}/api/asset-classes`),

  listAssetGroups: (userId: string) =>
    http<AssetGroup[]>(`${API_BASE_URL}/api/asset-groups?userId=${encodeURIComponent(userId)}`),

  /**
   * si-assets-1 (D1): tạo IDEMPOTENT bộ nhóm định sẵn cho chính người đăng nhập
   * và trả về danh sách nhóm đã sắp thứ tự (định sẵn trước, "Nhóm cũ" cuối).
   */
  ensureAssetGroups: () =>
    http<AssetGroup[]>(`${API_BASE_URL}/api/asset-groups/ensure`, { method: "POST" }),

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
    /** si-assets-1 (D1): bỏ trống → server tự đặt vào nhóm định sẵn theo loại tài sản. */
    groupId?: number;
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

  /**
   * si-assets-3 (D3): làm mới giá cho các khoản định giá tự động (chứng khoán / crypto / vàng).
   * `failed` luôn kèm lý do cụ thể từng khoản — UI hiển thị nguyên văn, không im lặng.
   */
  refreshPrices: () =>
    http<{
      refreshed: Array<{ key: string; symbol: string | null; name: string; price: number; source: string; asOf: string }>;
      failed: Array<{ key: string | null; symbol: string | null; name: string; error: string }>;
    }>(`${API_BASE_URL}/api/portfolio/refresh-prices`, { method: "POST", body: JSON.stringify({}) }),

  /**
   * si-assets-4 (D2): sản phẩm đầu tư tham khảo + lợi suất bình quân năm (dữ kiện lịch sử, có nguồn + kỳ).
   * Không đủ dữ liệu thì `avgReturnPct: null` + `nullReason` — UI hiện nguyên văn lý do.
   */
  investmentProducts: () => http<InvestmentProductsResponse>(`${API_BASE_URL}/api/investment-products`),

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
