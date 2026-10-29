import { z } from "zod";

export const APP_NAME = "smart-invest";

export const HealthResponseSchema = z.object({
  ok: z.boolean(),
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;

// ── Backtest domain types (B3-N07) ──────────────────────────

/** Một dòng giá CSV từ research/data/ */
export interface PriceRow {
  date: string; // ISO yyyy-mm-dd
  ticker: string;
  close: number;
  open: number;
  high: number;
  low: number;
  volume: number;
}

/** Chuỗi giá đang hoạt động, đã sort theo date ascending */
export interface PriceSeries {
  ticker: string;
  rows: PriceRow[];
}

/** Phân bổ tài sản: asset class → trọng số (0–1) */
export interface Allocation {
  assetClass: string;
  weight: number; // 0..1, tổng tất cả = 1.0
}

/** Cài đặt tái cơ cấu */
export interface RebalancePolicy {
  /** "none" | "monthly" | "quarterly" | "annual" | "threshold" */
  frequency: "none" | "monthly" | "quarterly" | "annual" | "threshold";
  /** Khi frequency="threshold": tái cơ cấu nếu lệch trọng số thực > threshold (0..1) */
  threshold?: number;
}

/** Phí giao dịch: % trên giá trị mỗi lượt rebalance (mặc định 0.15%) */
export interface FeePolicy {
  rate: number; // 0..1, mặc định 0.0015
}

/** Cửa sổ thời gian backtest */
export interface BacktestPeriod {
  startDate: string; // ISO, inclusive
  endDate: string; // ISO, inclusive
}

/** Đầu vào cho engine backtest */
export interface BacktestInput {
  /** Map assetClass → ticker dùng trong PriceSeries */
  assetMap: Record<string, string>;
  allocations: Allocation[];
  rebalance: RebalancePolicy;
  fees: FeePolicy;
  period: BacktestPeriod;
  /** Giá trị khởi tạo danh mục (VND), mặc định 1_000_000 */
  initialCapital: number;
}

/** Điểm dữ liệu chuỗi giá trị danh mục */
export interface EquityPoint {
  date: string;
  value: number;
}

/** Báo cáo backtest */
export interface BacktestReport {
  cagr: number;
  volatility: number;
  maxDrawdown: number;
  sharpe: number;
  equityCurve: EquityPoint[];
  benchmarkEquity?: EquityPoint[];
  benchmarkReport?: Omit<BacktestReport, "equityCurve" | "benchmarkEquity" | "benchmarkReport">;
  period: BacktestPeriod;
  initialCapital: number;
  rebalanceEvents: number;
}
