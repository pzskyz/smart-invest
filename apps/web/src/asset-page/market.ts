import { API_BASE_URL, http } from "../api";

/**
 * Lớp định giá thị trường của API (GET /api/portfolio/summary → market.items) rút gọn
 * cho trang Tài sản: giá trị và vốn đã bỏ vào QUY ĐỔI VND của từng khoản.
 *
 * si-assets-2 (D4): tổng nhóm và tỷ trọng trong nhóm lấy từ đây (cùng nguồn với
 * trang Tổng quan) — không tự cộng chéo tiền tệ ở web. Khoản không quy đổi được
 * (valueVND = null) không vào tổng.
 */
export interface MarketItemVnd {
  valueVND: number | null;
  netInvestedVND: number | null;
}

export type MarketByItem = Map<number, MarketItemVnd>;

interface SummaryWithMarket {
  market?: {
    items?: Array<{ itemId: number; valueVND: number | null; netInvestedVND: number | null }>;
  };
}

/** Tải định giá thị trường theo khoản. Trả null nếu API lỗi/thiếu lớp market (trang vẫn dùng được). */
export async function fetchMarketByItem(): Promise<MarketByItem | null> {
  try {
    const sum = await http<SummaryWithMarket>(`${API_BASE_URL}/api/portfolio/summary`);
    const items = sum.market?.items;
    if (!Array.isArray(items)) return null;
    return new Map(items.map((i) => [i.itemId, { valueVND: i.valueVND, netInvestedVND: i.netInvestedVND }]));
  } catch {
    return null;
  }
}
