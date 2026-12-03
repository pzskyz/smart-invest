// Client API hồ sơ nhà đầu tư (J5a) — dùng chung cho trang Hồ sơ, trang Phân bổ và thẻ Dashboard.
import type {
  InvestorProfileResponse,
  ChannelFitResponse,
  MyAllocationGapResponse,
  MyAllocationResponse,
  StockScreenResponse,
  WatchlistResponse,
} from "@smart-invest/shared";
import { API_BASE_URL, HttpError, http } from "./api.js";

export interface InvestorQuestion {
  id: string;
  question: string;
  short: string;
  options: Array<{ id: string; label: string; score: number }>;
  optionConstraints?: Record<string, string[]>;
}

export interface QuestionsResponse {
  questions: InvestorQuestion[];
  bands: Array<{ id: string; label: string; min: number; max: number }>;
  disclaimer: string;
}

export const investorApi = {
  questions: () => http<QuestionsResponse>(`${API_BASE_URL}/api/investor-profile/questions`),
  /** null khi chưa có hồ sơ (404); lỗi khác ném tiếp. */
  getProfile: async (): Promise<InvestorProfileResponse | null> => {
    try {
      return await http<InvestorProfileResponse>(`${API_BASE_URL}/api/investor-profile`);
    } catch (e) {
      if (e instanceof HttpError && e.status === 404) return null;
      throw e;
    }
  },
  saveProfile: (body: { answers: Record<string, string>; constraints?: string[]; griTiltEnabled?: boolean; contextTiltEnabled?: boolean }) =>
    http<InvestorProfileResponse>(`${API_BASE_URL}/api/investor-profile`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteProfile: () =>
    http<{ deleted: boolean } | undefined>(`${API_BASE_URL}/api/investor-profile`, { method: "DELETE" }),
  /** J4 — so gia sản thật với phân bổ đã chọn. null khi chưa có hồ sơ (404). */
  myAllocationGap: async (): Promise<MyAllocationGapResponse | null> => {
    try {
      return await http<MyAllocationGapResponse>(`${API_BASE_URL}/api/my-allocation/gap`);
    } catch (e) {
      if (e instanceof HttpError && e.status === 404) return null;
      throw e;
    }
  },
  /** K1b — đặc tính 6 loại kênh × hồ sơ. null khi chưa có hồ sơ (404). */
  channelFit: async (): Promise<ChannelFitResponse | null> => {
    try {
      return await http<ChannelFitResponse>(`${API_BASE_URL}/api/channel-fit`);
    } catch (e) {
      if (e instanceof HttpError && e.status === 404) return null;
      throw e;
    }
  },
  /** K4 — danh sách theo dõi + sự kiện */
  watchlist: () => http<WatchlistResponse>(`${API_BASE_URL}/api/watchlist`),
  watch: (symbol: string, body: { note?: string | null; alertPct?: number } = {}) =>
    http<{ symbol: string; note: string | null; alertPct: number }>(`${API_BASE_URL}/api/watchlist/${encodeURIComponent(symbol)}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  unwatch: (symbol: string) => http<undefined>(`${API_BASE_URL}/api/watchlist/${encodeURIComponent(symbol)}`, { method: "DELETE" }),
  /** K3 — lọc VN30 theo hồ sơ. null khi chưa có hồ sơ (404); 503 (chưa dữ liệu) ném HttpError. */
  stockScreen: async (): Promise<StockScreenResponse | null> => {
    try {
      return await http<StockScreenResponse>(`${API_BASE_URL}/api/stock-screen`);
    } catch (e) {
      if (e instanceof HttpError && e.status === 404) return null;
      throw e;
    }
  },
  /** null khi chưa có hồ sơ (404). */
  myAllocation: async (): Promise<MyAllocationResponse | null> => {
    try {
      return await http<MyAllocationResponse>(`${API_BASE_URL}/api/my-allocation`);
    } catch (e) {
      if (e instanceof HttpError && e.status === 404) return null;
      throw e;
    }
  },
};
