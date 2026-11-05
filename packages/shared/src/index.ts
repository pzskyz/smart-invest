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
  currency: z.string().min(1).max(8).optional(),
  unit: z.string().max(50).optional(),
  valuationMode: z.enum(["auto", "manual", "cashflow"]).optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
});
export type CreateAssetItem = z.infer<typeof CreateAssetItemSchema>;

export const UpdateAssetItemSchema = z
  .object({
    name: z.string().min(1).max(200).optional(),
    currency: z.string().min(1).max(8).optional(),
    unit: z.string().max(50).optional(),
    valuationMode: z.enum(["auto", "manual", "cashflow"]).optional(),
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
    "escrow",
  ]),
  qty: z.string().optional(), // numeric dạng string (zod không parse decimal trực tiếp)
  price: z.string().optional(),
  fee: z.string().optional(),
  date: z.string().optional(), // ISO datetime — optional, default = now (route xử lý)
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

// ── Goal-based planning types (B3-N08) ──────────────────────

/** Kiểu mục tiêu */
export type GoalTargetType = "amount" | "return";

/** Đầu vào cho goal-based planning */
export interface GoalInput {
  /** "amount" = số tiền VND cuối kỳ; "return" = % return/năm */
  targetType: GoalTargetType;
  /** Số tiền VND (khi targetType="amount") hoặc % return/năm dạng thập phân (0.08 = 8%) */
  targetValue: number;
  /** Thời hạn đầu tư (năm) */
  horizonYears: number;
  /** Dung sai max drawdown (0..1) — rủi ro tối đa người dùng chấp nhận */
  maxDrawdownTolerance: number;
  /** Vốn ban đầu (VND) */
  initialCapital: number;
  /** Đóng góp định kỳ hàng tháng (VND/tháng, mặc định 0) */
  monthlyContribution?: number;
  /** Map assetClass → ticker (dùng cho priceData) */
  assetMap: Record<string, string>;
  /** Danh sách asset class có thể phân bổ — để grid search đảo ngược */
  candidateAssetClasses: string[];
  /**
   * GRI hiện tại (0–100, optional) — cộng biến rủi ro vào Monte Carlo (B3-N11):
   * GRI cao → volatility phóng đại (×1 + gri/100*0.5) + drift năm giảm
   * (−gri/100*2%) → dải P10/P50/P90 dẹt xuống. Undefined = không áp
   * (backward compatible — kết quả B3-N10 giữ nguyên).
   */
  currentGri?: number;
}

/** Kết quả goal-based planning */
export interface GoalResult {
  /** Xác suất đạt mục tiêu (0..1) — từ Monte Carlo */
  successProbability: number;
  /** Giá trị danh mục cuối kỳ — percentile 10 */
  p10: number;
  /** Giá trị danh mục cuối kỳ — percentile 50 (median) */
  p50: number;
  /** Giá trị danh mục cuối kỳ — percentile 90 */
  p90: number;
  /** Dải phân bổ đề xuất gần nhất thỏa %risk + mục tiêu */
  suggestedAllocations: Allocation[];
  /** Disclaimer bắt buộc — không phải cam kết hay tư vấn đầu tư */
  disclaimer: string;
  /** Số kịch bản Monte Carlo đã chạy */
  scenarios: number;
  /** Max drawdown trung bình qua các kịch bản (0..1) */
  avgMaxDrawdown: number;
}

// ── Disclaimer (B3-N09) ──────────────────────────────────────

/** Disclaimer bắt buộc cho mọi output backtest — hiển thị cùng kết quả */
export const BACKTEST_DISCLAIMER =
  "Kết quả backtest dựa trên dữ liệu lịch sử — tham khảo, không phải cam kết hay tư vấn đầu tư.";

// ── API Backtest types (B3-N09) ──────────────────────────────

/** Yêu cầu chạy backtest từ UI Model Lab */
export interface BacktestRequest {
  /** Danh sách phân bổ (asset class → trọng số) */
  allocations: Allocation[];
  /** Map assetClass → ticker (VD: { "securities": "VNINDEX", "gold": "GC=F" }) */
  assetMap: Record<string, string>;
  /** Giai đoạn backtest */
  period: BacktestPeriod;
  /** Chính sách tái cơ cấu */
  rebalance: RebalancePolicy;
  /** Phí giao dịch */
  fees: FeePolicy;
  /** Vốn ban đầu (VND), mặc định 1.000.000 */
  initialCapital: number;
  /** Ticker benchmark (VD: "VNINDEX") */
  benchmarkTicker: string;
  /** Tên mô hình (cho bảng so sánh) */
  label: string;
}

/** Kết quả 1 mô hình backtest */
export interface BacktestModelResult {
  label: string;
  cagr: number;
  volatility: number;
  maxDrawdown: number;
  sharpe: number;
  initialCapital: number;
  rebalanceEvents: number;
  equityCurve: EquityPoint[];
  benchmarkEquity: EquityPoint[];
  period: BacktestPeriod;
}

/** Response cho POST /api/backtest/run */
export interface BacktestRunResponse {
  models: BacktestModelResult[];
  disclaimer: string;
  benchmarkTicker: string;
  /** Sự kiện kinh tế-địa chính trị trong kỳ backtest (R14 dataset — B3-N09b) */
  events?: BacktestEvent[];
}

/** Sự kiện kinh tế-địa chính trị gắn lên timeline backtest (R14 dataset — B3-N09b) */
export interface BacktestEvent {
  /** Ngày sự kiện (ISO yyyy-mm-dd) */
  date: string;
  /** Tên ngắn sự kiện (tiếng Việt) */
  event: string;
  /** Loại: pandemic/monetary/geopolitical/election/policy/market_crash */
  category: string;
  /** Gợi ý tác động lên thị trường VN */
  impactHint: string;
}


// ── Auth types (B3-N16 — Backend Auth/User MVP) ──────────────

/** Body POST /api/auth/login */
export interface LoginRequest {
  username: string;
  password: string;
}

/** Response login thành công — token dùng cho header Authorization: Bearer */
export interface LoginResponse {
  token: string;
  userId: string;
}
