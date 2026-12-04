import { z } from "zod";

export const APP_NAME = "smart-invest";

export const HealthResponseSchema = z.object({
  ok: z.boolean(),
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;

// Schemas API Module A — dùng cho Fastify body validation ở B2-N04.
// userId truyền qua body/query dạng UUID (TODO: auth ở Phase sau).

export const CreateAssetGroupSchema = z.object({
  // si-P0-idor: tuỳ chọn — server lấy chủ nhóm từ token; gửi kèm mà khác token → 403
  userId: z.string().uuid().optional(),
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
  /** null khi biến động ≈ 0 (Sharpe không áp dụng) */
  sharpe: number | null;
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
  sharpe: number | null;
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

/** Body POST /api/auth/register (đăng ký tự phục vụ; chế độ do env REGISTRATION quyết định) */
export interface RegisterRequest {
  username: string;
  password: string;
  inviteCode?: string;
}

/** Response login thành công — token dùng cho header Authorization: Bearer */
export interface LoginResponse {
  token: string;
  userId: string;
}

// ── B3-N45 L4 — thang band GRI plan 4.2 (MỘT NGUỒN cho mọi bề mặt) ──────
// Trước đây 4 bề mặt dùng 4 thang lệch nhau (E5: GRI 60,49 mang 4 nhãn
// khác nhau — Dashboard "rủi ro cao" biên ≤51, GriPage "ORANGE" biên <51,
// Telegram ">51 AMBER", chuông "cảnh báo vàng"). Mọi bề mặt giờ gọi griBand()
// từ đây — KHÔNG hardcode band nữa.

export type GriBandId = "an_toan" | "canh_giac" | "nguy_co_cao" | "khung_hoang";

export interface GriBand {
  id: GriBandId;
  /** Nhãn tiếng Việt theo plan 4.2 */
  label: string;
  /** Miêu tả khoảng (hiển thị) */
  range: string;
  /** Tailwind màu chữ — xanh/vàng/cam/đỏ */
  textClass: string;
  /** Tailwind cho badge */
  badgeClass: string;
  /** Tailwind cho bar sparkline */
  barClass: string;
}

/** Bảng band theo plan 4.2: [0,26) · [26,51) · [51,76) · [76,100] */
export const GRI_BANDS: Array<{ max: number; band: GriBand }> = [
  {
    max: 26,
    band: {
      id: "an_toan",
      label: "An toàn",
      range: "[0,26)",
      textClass: "text-emerald-600",
      badgeClass: "bg-emerald-100 text-emerald-800",
      barClass: "bg-emerald-500",
    },
  },
  {
    max: 51,
    band: {
      id: "canh_giac",
      label: "Cảnh giác",
      range: "[26,51)",
      textClass: "text-amber-600",
      badgeClass: "bg-amber-100 text-amber-800",
      barClass: "bg-amber-500",
    },
  },
  {
    max: 76,
    band: {
      id: "nguy_co_cao",
      label: "Nguy cơ cao",
      range: "[51,76)",
      textClass: "text-orange-600",
      badgeClass: "bg-orange-100 text-orange-800",
      barClass: "bg-orange-500",
    },
  },
  {
    max: Number.POSITIVE_INFINITY,
    band: {
      id: "khung_hoang",
      label: "Khủng hoảng",
      range: "[76,100]",
      textClass: "text-red-600",
      badgeClass: "bg-red-100 text-red-800",
      barClass: "bg-red-500",
    },
  },
];

/** griBand — HÀM DUY NHẤT xếp band theo thang plan 4.2 (L4).
 * v < 0 hoặc > 100 → band biên gần nhất (clamp 0-100). */
export function griBand(v: number): GriBand {
  const x = Math.min(100, Math.max(0, v));
  for (const entry of GRI_BANDS) {
    if (x < entry.max) return entry.band;
  }
  return GRI_BANDS[GRI_BANDS.length - 1]!.band;
}

/** Thứ tự nghiêm trọng band (để so "vượt LÊN band") */
export function griBandRank(id: GriBandId): number {
  return GRI_BANDS.findIndex((b) => b.band.id === id);
}

// ── B3-N45 L5 — chuông GRI theo SỰ KIỆN (không theo trạng thái) ─────────
// Trạng thái (GRI ≥26 liên tục) tạo nhiễu hằng ngày (E6). Thông báo chỉ khi:
//   (a) vượt LÊN 1 band so phiên trước;
//   (b) |Δ| ≥ 10 so phiên trước;
//   (c) |Δ| ≥ 20 trong 7 phiên.
// id THEO SỰ KIỆN: band-up → `gri-<bandId>-<ngày vào band>`; Δ → `gri-d10-<date>`
// / `gri-d20-<date>`. Đứng yên 1 band + Δ nhỏ → 0 thông báo mới.

export interface GriHistoryPoint {
  date: string;
  gri: number;
}

export interface GriEventAlert {
  /** id sự kiện — idempotent (chuông/Telegram dùng làm key đã-gửi) */
  id: string;
  kind: "band_up" | "delta10" | "delta20_7";
  /** Phiên sự kiện xảy ra */
  date: string;
  bandId?: GriBandId;
  /** Nhãn hiển thị (từ griBand — một nguồn L4) */
  label: string;
  detail: string;
}

export function griEventAlerts(history: GriHistoryPoint[]): GriEventAlert[] {
  const sorted = [...history].sort((a, b) => (a.date < b.date ? -1 : 1));
  const events: GriEventAlert[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const cur = sorted[i]!;
    const prev = sorted[i - 1]!;
    const curBand = griBand(cur.gri);
    const prevBand = griBand(prev.gri);

    // (a) vượt LÊN band
    if (griBandRank(curBand.id) > griBandRank(prevBand.id)) {
      events.push({
        id: `gri-${curBand.id}-${cur.date}`,
        kind: "band_up",
        date: cur.date,
        bandId: curBand.id,
        label: `GRI vào band ${curBand.label}`,
        detail: `${cur.gri.toFixed(1)} (phiên ${cur.date}) — vượt lên từ band ${prevBand.label} (${prev.gri.toFixed(1)}).`,
      });
    }

    // (b) Δ ≥ 10 so phiên trước
    const d1 = cur.gri - prev.gri;
    if (Math.abs(d1) >= 10) {
      events.push({
        id: `gri-d10-${cur.date}`,
        kind: "delta10",
        date: cur.date,
        label: `GRI nhảy ${d1 >= 0 ? "+" : ""}${d1.toFixed(1)} điểm/phiên`,
        detail: `${prev.gri.toFixed(1)} → ${cur.gri.toFixed(1)} (phiên ${cur.date}) — biến động mạnh ≥10 điểm.`,
      });
    }

    // (c) |Δ| ≥ 20 trong 7 phiên
    if (i >= 7) {
      const week = sorted[i - 7]!;
      const d7 = cur.gri - week.gri;
      if (Math.abs(d7) >= 20) {
        events.push({
          id: `gri-d20-${cur.date}`,
          kind: "delta20_7",
          date: cur.date,
          label: `GRI biến động ${d7 >= 0 ? "+" : ""}${d7.toFixed(1)} điểm/7 phiên`,
          detail: `${week.gri.toFixed(1)} → ${cur.gri.toFixed(1)} (phiên ${cur.date}) — vượt ngưỡng 20 điểm/7 phiên.`,
        });
      }
    }
  }
  return events;
}

// ── J5a — Hồ sơ nhà đầu tư + "Phân bổ của TÔI" (API schemas) ───────────────
// Ngữ nghĩa (đáp án phải thuộc câu hỏi/option có thật) do API kiểm bằng
// INVESTOR_QUESTIONS của @smart-invest/backtest; shared chỉ giữ hình dạng.

export const InvestorProfileUpsertSchema = z
  .object({
    /** map questionId → optionId của bảng hỏi J1 (đủ 10 câu) */
    answers: z.record(z.string().min(1).max(60), z.string().min(1).max(60)),
    /** ràng buộc bổ sung ngoài ràng buộc suy ra từ đáp án (vd "không crypto") */
    constraints: z.array(z.string().min(1).max(60)).max(10).optional(),
    /** bật/tắt nghiêng theo GRI (J3) — hồ sơ mới mặc định TẮT; không gửi → giữ giá trị đã lưu */
    griTiltEnabled: z.boolean().optional(),
    /** áp 3 chỉ báo bối cảnh vào phân bổ — mặc định TẮT; không gửi → giữ giá trị đã lưu */
    contextTiltEnabled: z.boolean().optional(),
  })
  .strict();
export type InvestorProfileUpsert = z.infer<typeof InvestorProfileUpsertSchema>;

export const InvestorProfileResponseSchema = z.object({
  band: z.object({ id: z.string(), label: z.string() }),
  score: z.number().int(),
  scoreRange: z.object({ min: z.number().int(), max: z.number().int() }),
  answers: z.record(z.string(), z.string()),
  constraints: z.array(z.string()),
  griTiltEnabled: z.boolean(),
  contextTiltEnabled: z.boolean().default(false),
  createdAt: z.string(),
  updatedAt: z.string(),
  disclaimer: z.string(),
});
export type InvestorProfileResponse = z.infer<typeof InvestorProfileResponseSchema>;

const AllocationWeightSchema = z.object({
  assetClass: z.string(),
  label: z.string(),
  weight: z.number(),
});
const BacktestMetricsSchema = z.object({
  cagr: z.number(),
  volatility: z.number(),
  maxDrawdown: z.number(),
  /** null khi biến động ≈ 0 — Sharpe không áp dụng */
  sharpe: z.number().nullable(),
});

export const MyAllocationResponseSchema = z.object({
  /** Chỉ báo bối cảnh (tuỳ chọn — thiếu dữ liệu thì không có) */
  context: z.lazy(() => ContextIndicatorsSchema).optional(),
  profile: z.object({
    band: z.object({ id: z.string(), label: z.string() }),
    score: z.number().int(),
    constraints: z.array(z.string()),
    griTiltEnabled: z.boolean(),
    updatedAt: z.string(),
  }),
  template: z.object({
    name: z.string(),
    ranges: z.array(
      z.object({ assetClass: z.string(), label: z.string(), min: z.number(), max: z.number() }),
    ),
    /** trọng số midpoint đã chuẩn hoá (đã loại lớp bị ràng buộc) — trước nghiêng GRI */
    weights: z.array(AllocationWeightSchema),
    metrics: BacktestMetricsSchema.extend({ recoveryDays: z.number().nullable() }),
    perClass: z.array(
      z.object({
        assetClass: z.string(),
        label: z.string(),
        metrics: BacktestMetricsSchema.extend({ recoveryDays: z.number().nullable() }),
      }),
    ),
    period: z.object({ startDate: z.string(), endDate: z.string() }),
    assumptions: z.array(z.string()),
    limitations: z.array(z.string()),
    pastLabel: z.string(),
  }),
  tilt: z.object({
    enabled: z.boolean(),
    applied: z.boolean(),
    gri: z.object({
      value: z.number().nullable(),
      date: z.string().nullable(),
      stale: z.boolean(),
      bandId: z.string().nullable(),
      bandLabel: z.string().nullable(),
    }),
    originalWeights: z.array(AllocationWeightSchema),
    adjustedWeights: z.array(AllocationWeightSchema),
    adjustments: z.array(
      z.object({ assetClass: z.string(), label: z.string(), delta: z.number(), reason: z.string() }),
    ),
    reasons: z.array(z.string()),
    backtestWithout: BacktestMetricsSchema,
    backtestWith: BacktestMetricsSchema,
  }),
  excludedClasses: z.array(z.string()),
  constraintNotes: z.array(z.string()),
  /** "why" cho mọi con số: mỗi dòng gắn 1 chủ đề + lý do/nguồn */
  why: z.array(z.object({ subject: z.string(), text: z.string() })),
  disclaimer: z.string(),
});
export type MyAllocationResponse = z.infer<typeof MyAllocationResponseSchema>;

/** Chỉ báo bối cảnh theo lớp (nghiên cứu 03/12) — hiển thị + xem trước, CHƯA áp vào phân bổ. */
export const ContextIndicatorsSchema = z.object({
  indicators: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      value: z.number().nullable(),
      threshold: z.number(),
      asOf: z.string().nullable(),
      active: z.boolean(),
      stale: z.boolean(),
      text: z.string(),
      evidence: z.string(),
    }),
  ),
  /** Trọng số nếu áp các chỉ báo đang bật lên phân bổ hiện tại (đã kẹp vào dải bậc) */
  previewWeights: z.array(AllocationWeightSchema),
  activeCount: z.number().int(),
  /** người dùng bật áp chỉ báo trong hồ sơ */
  enabled: z.boolean().default(false),
  /** đã áp vào phân bổ (enabled + có chỉ báo vượt ngưỡng) — khi đó J4 so với previewWeights */
  applied: z.boolean().default(false),
  disclaimer: z.string(),
});
export type ContextIndicators = z.infer<typeof ContextIndicatorsSchema>;

/** A7 — GET /api/me/audit: nhật ký thao tác của chính user (mới → cũ, phân trang theo id). */
export const AuditLogResponseSchema = z.object({
  items: z.array(
    z.object({
      id: z.number().int(),
      at: z.string(),
      action: z.string(),
      entity: z.string(),
      entityId: z.string().nullable(),
      summary: z.record(z.string(), z.unknown()),
    }),
  ),
  nextCursor: z.number().int().nullable(),
});
export type AuditLogResponse = z.infer<typeof AuditLogResponseSchema>;

/** K1b — GET /api/channel-fit: 6 loại kênh × hồ sơ J1 × ngữ cảnh GRI (chỉ nói về LOẠI kênh). */
export const ChannelFitLabelSchema = z.enum(["khop", "can_nhac", "lech", "loai_theo_rang_buoc"]);
export const ChannelFitResponseSchema = z.object({
  profile: z.object({
    band: z.object({ id: z.string(), label: z.string() }),
    /** số % biến động/năm người dùng chọn (null = không có số) */
    volTolerance: z.number().nullable(),
    constraints: z.array(z.string()),
    griTiltEnabled: z.boolean(),
  }),
  limits: z.object({ drawdownLimit: z.number(), volLimit: z.number().nullable() }),
  gri: z.object({
    value: z.number().nullable(),
    date: z.string().nullable(),
    bandId: z.string().nullable(),
    bandLabel: z.string().nullable(),
    stale: z.boolean(),
    /** có thêm ngữ cảnh GRI vào thẻ hay không */
    contextApplied: z.boolean(),
    /** lý do không thêm (stale / thiếu / tắt) — null khi có thêm */
    note: z.string().nullable(),
  }),
  items: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      fit: ChannelFitLabelSchema,
      fitLabel: z.string(),
      reasons: z.array(z.string()),
      context: z.array(z.string()),
      measure: z.object({
        measured: z.boolean(),
        volAnn: z.number().nullable(),
        maxDrawdown: z.number().nullable(),
        worstYear: z.object({ year: z.number().int(), ret: z.number() }).nullable(),
        cagr: z.number().nullable(),
        period: z.object({ startDate: z.string(), endDate: z.string() }).nullable(),
        measureSource: z.string(),
        notes: z.array(z.string()),
        liquidity: z.string(),
        typicalCost: z.string(),
        staticSource: z.string(),
        lockedTerm: z.boolean(),
        pastLabel: z.string(),
      }),
    }),
  ),
  staticUpdatedAt: z.string(),
  pastLabel: z.string(),
  disclaimer: z.string(),
});
export type ChannelFitResponse = z.infer<typeof ChannelFitResponseSchema>;

/** J4 — GET /api/my-allocation/gap: gia sản thật vs phân bổ đã chọn (chỉ nói về LOẠI tài sản). */
export const MyAllocationGapResponseSchema = z.object({
  state: z.enum(["ok", "empty", "no_in_scope"]),
  /** Mẫu số = tổng 5 lớp trong phạm vi (VND) */
  denominatorVND: z.number(),
  layers: z.array(
    z.object({
      assetClass: z.string(),
      label: z.string(),
      amountVND: z.number(),
      currentPct: z.number(),
      range: z.object({ min: z.number(), max: z.number() }),
      targetPct: z.number(),
      excluded: z.boolean(),
      status: z.enum(["in_band", "below", "above"]),
      /** điểm % so với mép gần nhất của dải (trong dải = 0; âm = dưới dải) */
      gapPoints: z.number(),
      /** VND để về mép gần nhất (dương = thêm, âm = bớt) */
      adjustVND: z.number(),
      flagged: z.boolean(),
      message: z.string(),
    }),
  ),
  outside: z.array(z.object({ group: z.string(), label: z.string(), amountVND: z.number() })),
  liabilities: z.object({ amountVND: z.number() }),
  unpriced: z.object({ count: z.number().int(), reason: z.string() }).nullable(),
  tiltApplied: z.boolean(),
  threshold: z.number(),
  flaggedCount: z.number().int(),
  mapping: z.array(
    z.object({ assetClassCode: z.string(), currency: z.string(), to: z.string(), note: z.string() }),
  ),
  why: z.array(z.object({ subject: z.string(), text: z.string() })),
  disclaimer: z.string(),
  profile: z.object({
    band: z.object({ id: z.string(), label: z.string() }),
    griTiltEnabled: z.boolean(),
  }),
  gri: z.object({
    value: z.number().nullable(),
    date: z.string().nullable(),
    stale: z.boolean(),
    bandId: z.string().nullable(),
    bandLabel: z.string().nullable(),
  }),
  totalVND: z.number(),
  /** Bản chất giá trị: vốn đã bỏ vào (giá vốn ròng), KHÔNG phải giá thị trường */
  valuationBasis: z.literal("net_invested"),
  valuationBasisLabel: z.string(),
  /** Khoản có tiền tệ ngoài danh sách hỗ trợ (đã suy theo loại tài sản, không đoán thầm) */
  warnings: z.array(
    z.object({
      itemId: z.number().int(),
      itemName: z.string(),
      storedCurrency: z.string().nullable(),
      usedCurrency: z.string(),
      reason: z.string(),
    }),
  ),
  importHint: z.string().nullable(),
});
export type MyAllocationGapResponse = z.infer<typeof MyAllocationGapResponseSchema>;

/** K3 — GET /api/stock-screen: lọc VN30 theo hồ sơ (trong/vượt ngưỡng + lý do; KHÔNG xếp hạng). */
export const StockScreenResponseSchema = z.object({
  profile: z.object({
    band: z.object({ id: z.string(), label: z.string() }),
    volTolerance: z.number().nullable(),
    constraints: z.array(z.string()),
  }),
  thresholds: z.object({
    drawdownLimit: z.number(),
    volLimit: z.number().nullable(),
    betaLimit: z.number(),
    liquidityMinVnd: z.number(),
    shortHorizon: z.boolean(),
  }),
  data: z.object({
    listSource: z.string().nullable(),
    fetchedAt: z.string().nullable(),
    lastDate: z.string().nullable(),
    stale: z.boolean(),
    universeSize: z.number(),
  }),
  items: z.array(
    z.object({
      symbol: z.string(),
      sector: z.string(),
      exchange: z.string(),
      label: z.enum(["trong_nguong", "vuot_nguong", "chua_du_du_lieu", "loai_theo_rang_buoc"]),
      labelText: z.string(),
      checks: z.array(z.object({ id: z.string(), pass: z.boolean(), text: z.string() })),
      notes: z.array(z.string()),
      inMyPortfolio: z.boolean(),
      measure: z.object({
        sessions: z.number(),
        from: z.string().nullable(),
        to: z.string().nullable(),
        volAnn: z.number().nullable(),
        maxDrawdown: z.number().nullable(),
        beta: z.number().nullable(),
        worstYear: z.number().nullable(),
        liquidityVnd: z.number().nullable(),
      }),
    }),
  ),
  counts: z.record(z.string(), z.number()),
  mySectorShares: z.array(z.object({ sector: z.string(), share: z.number() })),
  summaryNote: z.string().nullable(),
  guide: z.string(),
  defaultView: z.enum(["table", "collapsed"]),
  disclaimer: z.string(),
});
export type StockScreenResponse = z.infer<typeof StockScreenResponseSchema>;

/** K2 — GET /api/stock/:symbol: "Mã này trong tài sản của TÔI" — DỮ KIỆN có nguồn + ngày, tách DIỄN GIẢI;
 * KHÔNG giá mục tiêu, KHÔNG nhãn đánh giá mua/bán. */
export const StockDetailResponseSchema = z.object({
  symbol: z.string(),
  sector: z.string(),
  exchange: z.string(),
  facts: z.object({
    price: z.object({ last: z.number().nullable(), date: z.string().nullable(), high52w: z.number().nullable(), low52w: z.number().nullable(), change1y: z.number().nullable(), source: z.string() }),
    fundamentals: z
      .object({
        asOf: z.string(),
        pe: z.number().nullable(),
        eps: z.number().nullable(),
        marketCap: z.number().nullable(),
        dividendYield: z.number().nullable(),
        foreignOwnership: z.number().nullable(),
        salesTtm: z.number().nullable(),
        netProfitTtm: z.number().nullable(),
        source: z.string(),
      })
      .nullable(),
    measure: z.object({
      sessions: z.number(),
      from: z.string().nullable(),
      to: z.string().nullable(),
      volAnn: z.number().nullable(),
      maxDrawdown: z.number().nullable(),
      beta: z.number().nullable(),
      worstYear: z.number().nullable(),
      liquidityVnd: z.number().nullable(),
    }),
  }),
  position: z.object({
    held: z.boolean(),
    qty: z.number(),
    valueVND: z.number(),
    shareOfTotal: z.number().nullable(),
    shareOfVn30Holdings: z.number().nullable(),
    sectorShareOfVn30Holdings: z.number().nullable(),
    note: z.string(),
  }),
  /** So với ngưỡng hồ sơ (null khi chưa có hồ sơ) */
  profileFit: z
    .object({
      band: z.object({ id: z.string(), label: z.string() }),
      label: z.string(),
      labelText: z.string(),
      checks: z.array(z.object({ id: z.string(), pass: z.boolean(), text: z.string() })),
    })
    .nullable(),
  sectorPeers: z.array(z.string()),
  news: z.array(z.object({ date: z.string(), source: z.string(), headline: z.string(), link: z.string() })),
  interpretation: z.array(z.string()),
  disclaimer: z.string(),
});
export type StockDetailResponse = z.infer<typeof StockDetailResponseSchema>;

/** K4 — danh sách theo dõi + sự kiện có nguồn (biến động giá ≥ ngưỡng, tin mới có nhắc mã). */
export const WatchlistUpsertSchema = z
  .object({
    /** nhật ký luận điểm do người dùng tự ghi */
    note: z.string().max(2000).nullable().optional(),
    alertPct: z.number().min(1).max(30).optional(),
  })
  .strict();
export const WatchlistResponseSchema = z.object({
  items: z.array(
    z.object({
      symbol: z.string(),
      sector: z.string().nullable(),
      note: z.string().nullable(),
      alertPct: z.number(),
      lastPrice: z.number().nullable(),
      lastDate: z.string().nullable(),
      change1d: z.number().nullable(),
      createdAt: z.string(),
      updatedAt: z.string(),
    }),
  ),
  events: z.array(
    z.object({
      id: z.string(),
      symbol: z.string(),
      kind: z.enum(["gia", "tin"]),
      date: z.string(),
      text: z.string(),
      link: z.string().nullable(),
    }),
  ),
  maxItems: z.number().int(),
  disclaimer: z.string(),
});
export type WatchlistResponse = z.infer<typeof WatchlistResponseSchema>;

// si-assets-1 (D1) — nhóm tài sản định sẵn.
export { PRESET_ASSET_GROUPS, LEGACY_GROUP_NAME, type PresetAssetGroup } from "./asset-groups.js";

// si-assets-2 (D4) — một nguồn số cho "số lượng × đơn giá" (dùng chung API + web).
export {
  valueItem,
  SNAPSHOT_STALE_DAYS,
  type ItemValuation,
  type ItemValuationInput,
  type ValuationBasis,
  type ValuationTx,
} from "./item-valuation.js";

// si-assets-4 (D2) — sản phẩm đầu tư tham khảo (dữ kiện lịch sử có nguồn + kỳ).
export {
  INVESTMENT_PRODUCTS_DISCLAIMER,
  InvestmentProductSchema,
  InvestmentProductsResponseSchema,
  type InvestmentProduct,
  type InvestmentProductsResponse,
} from "./investment-products.js";
