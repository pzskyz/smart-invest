// Kiểu dữ liệu GET /api/portfolio/summary mà trang Tổng quan dùng.
export interface MarketValuationSummary {
  totalVND: number;
  netInvestedVND: number;
  diffVND: number;
  staleCount: number;
  byBasis: Record<"price_snapshot" | "revaluation" | "net_invested", { count: number; valueVND: number }>;
  label: string;
}

export interface PortfolioSummary {
  totalVND: number;
  warnings?: Array<{ itemId: number; itemName: string; storedCurrency: string | null; usedCurrency: string; reason: string }>;
  meta?: { valuationBasisLabel?: string };
  /** si-market-valuation: lớp định giá thị trường (có thể thiếu ở API cũ) */
  market?: MarketValuationSummary;
  byCurrency: Array<{ currency: string; amount: number; rate?: number; rateDate?: string; amountVND?: number }>;
  unpriced: Array<{ itemId: number; currency: string }>;
  disclaimer: string;
}
