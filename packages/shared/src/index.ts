import { z } from "zod";

export const APP_NAME = "smart-invest";

export const HealthResponseSchema = z.object({
  ok: z.boolean(),
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;

// Schemas API Module A — dùng cho Fastify body validation ở B2-N04.
// userId truyền qua body/query dạng UUID (TODO: auth ở Phase sau).

export const CreateAssetGroupSchema = z.object({
  userId: z.string().uuid(),
  name: z.string().min(1).max(200),
});
export type CreateAssetGroup = z.infer<typeof CreateAssetGroupSchema>;

export const CreateAssetItemSchema = z.object({
  groupId: z.number().int().positive(),
  assetClassCode: z.string().min(1).max(40),
  name: z.string().min(1).max(200),
  currency: z.string().min(3).max(3).optional(),
  valuationMode: z.enum(["auto", "manual"]).optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
});
export type CreateAssetItem = z.infer<typeof CreateAssetItemSchema>;

export const UpdateAssetItemSchema = z
  .object({
    name: z.string().min(1).max(200).optional(),
    currency: z.string().min(3).max(3).optional(),
    valuationMode: z.enum(["auto", "manual"]).optional(),
    meta: z.record(z.string(), z.unknown()).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "phải có ít nhất 1 trường cập nhật",
  });
export type UpdateAssetItem = z.infer<typeof UpdateAssetItemSchema>;

export const CreateTransactionSchema = z.object({
  type: z.enum([
    "buy",
    "sell",
    "deposit",
    "withdraw",
    "interest",
    "dividend",
    "rental_income",
    "revaluation",
    "fee",
    "other",
  ]),
  qty: z.string().optional(), // numeric dạng string (zod không parse decimal trực tiếp)
  price: z.string().optional(),
  fee: z.string().optional(),
  note: z.string().max(500).optional(),
});
export type CreateTransaction = z.infer<typeof CreateTransactionSchema>;

export const CreatePriceSnapshotSchema = z.object({
  symbol: z.string().min(1).max(40),
  price: z.string(),
  source: z.string().min(1).max(100),
  capturedAt: z.string().refine(
    (v) => !Number.isNaN(Date.parse(v)),
    "capturedAt phải là ISO datetime hợp lệ",
  ),
});
export type CreatePriceSnapshot = z.infer<typeof CreatePriceSnapshotSchema>;

export const ApiErrorSchema = z.object({
  error: z.string(),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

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
