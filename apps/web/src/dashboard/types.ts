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

// B3-N37: lãi suất sổ tiết kiệm so thị trường (GET /api/savings-compare).
export interface SavingsCompareData {
  holdings: Array<{ name: string; amount: number; estInterest12m: number }>;
  best: { bank: string; term: string; rate: number };
  table: Array<{ bank: string; term3m: number; term6m: number; term12m: number }>;
  updatedAt: string;
  source: string;
  disclaimer: string;
}

// B3-N38: nhắc định giá lại (GET /api/valuation-reminders).
export interface ValuationReminder {
  itemId: number;
  name: string;
  className?: string;
  lastValuedAt: string | null;
  daysSince: number | null;
  overdue: boolean;
}

export interface ValuationRemindersData {
  reminders: ValuationReminder[];
  cycleDays: number;
  disclaimer: string;
}

// B3-N41: tổng hợp tuần (POST /api/weekly-digest — engine PURE, không query DB).
export interface WeeklyDigestData {
  weekOf: string;
  sections: Array<{ title: string; lines: string[] }>;
  disclaimer: string;
}
