/**
 * B3-N24 — G1: Bảng mapping assetClass → risk factors (nền tảng X-Ray/stress
 * G2+G3). Factor ID DÙNG TÊN TRỤ CÓ SẴN trong GRI engine (gri-backtest
 * pillars: market / macro / sentiment / geopolitical / credit — khớp
 * scoreDaily registry). KHÔNG đụng composite/weight GRI hiện hành (plan v0.6).
 *
 * Upkeep: BA cập nhật mapping khi thêm class mới — ghi nguồn quyết định từng
 * dòng (xem research/data/README.md mục "Risk mapping upkeep").
 */

// ── Factor registry (khớp GRI engine pillars — KHÔNG đặt tên mới) ──

export type FactorId = "market" | "macro" | "sentiment" | "geopolitical" | "credit";

const FACTOR_IDS: ReadonlySet<string> = new Set([
  "market",
  "macro",
  "sentiment",
  "geopolitical",
  "credit",
]);

export interface RiskFactorWeight {
  factor: FactorId;
  /** Trọng số 0–1 (không gồm 0; tổng factors của 1 asset = 1) */
  weight: number;
}

/** Mapping assetClass → factors. Class khớp CLASS_DEFAULTS Assets UI. */
export const RISK_MAPPING: Record<string, RiskFactorWeight[]> = {
  // CK: rủi ro thị trường là chính; tín dụng phát hành + tâm lý tin tức phụ
  securities: [
    { factor: "market", weight: 0.6 },
    { factor: "credit", weight: 0.25 },
    { factor: "sentiment", weight: 0.15 },
  ],
  // Crypto: biến động thị trường cực mạnh + tâm lý tin tức chi phối lớn
  crypto: [
    { factor: "market", weight: 0.5 },
    { factor: "sentiment", weight: 0.4 },
    { factor: "credit", weight: 0.1 },
  ],
  // Vàng: vĩ mô (DXY/lãi suất/lạm phát) là chính + thị trường
  gold: [
    { factor: "macro", weight: 0.6 },
    { factor: "market", weight: 0.4 },
  ],
  // Tiền mặt: thanh khoản — gần như không risk factor GRI (giữ chỗ)
  cash: [{ factor: "macro", weight: 1 }],
  // Bảo hiểm: rủi ro vĩ mô (lãi suất chiết khấu) + tín dụng công ty bảo hiểm
  insurance: [
    { factor: "macro", weight: 0.6 },
    { factor: "credit", weight: 0.4 },
  ],
  // Trái phiếu/nợ: tín dụng phát hành + lãi suất vĩ mô
  debt: [
    { factor: "credit", weight: 0.6 },
    { factor: "macro", weight: 0.4 },
  ],
  // BĐS: vĩ mô (lãi suất vay, chính sách) + thị trường CK gián tiếp
  real_estate: [
    { factor: "macro", weight: 0.7 },
    { factor: "market", weight: 0.3 },
  ],
  // Cho vay: tín dụng người vay
  loan_receivable: [{ factor: "credit", weight: 1 }],
  // Xe: hụt hơi — vĩ mô (giá nhiên liệu, lãi suất trả góp)
  vehicle: [{ factor: "macro", weight: 1 }],
  // Khác: mặc định dàn đều 2 trụ chính (ghi nguồn — BA quyết định chung chung)
  other: [
    { factor: "market", weight: 0.5 },
    { factor: "macro", weight: 0.5 },
  ],
};

// ── Helpers ──────────────────────────────────────────────────

export type ValidateError =
  | { kind: "unknownClass"; assetClass: string }
  | { kind: "unknownFactor"; assetClass: string; factor: string }
  | { kind: "weightOutOfRange"; assetClass: string; factor: string; weight: number }
  | { kind: "weightSumNotOne"; assetClass: string; total: number };

/**
 * Validate toàn bộ mapping — bắt 3 loại lỗi (AC2):
 *   1. class lạ — không có trong RISK_MAPPING (gọi với class ngoài danh sách);
 *   2. factorId không có trong registry GRI (market/macro/sentiment/geo/credit);
 *   3. weight ngoài (0,1] hoặc tổng factors của 1 asset ≠ 1 (không normalize tự động).
 * Trả mảng lỗi — rỗng = mapping hợp lệ.
 */
export function validateRiskMapping(
  mapping: Record<string, RiskFactorWeight[]> = RISK_MAPPING,
): ValidateError[] {
  const errors: ValidateError[] = [];
  for (const [assetClass, factors] of Object.entries(mapping)) {
    let total = 0;
    for (const f of factors) {
      if (!FACTOR_IDS.has(f.factor)) {
        errors.push({ kind: "unknownFactor", assetClass, factor: f.factor });
      }
      if (!(f.weight > 0 && f.weight <= 1)) {
        errors.push({ kind: "weightOutOfRange", assetClass, factor: f.factor, weight: f.weight });
      }
      total += f.weight;
    }
    if (factors.length === 0) {
      // class có key nhưng rỗng → coi như weight sum lỗi (không normalize được)
      errors.push({ kind: "weightSumNotOne", assetClass, total: 0 });
    } else if (Math.abs(total - 1) > 1e-9) {
      errors.push({ kind: "weightSumNotOne", assetClass, total });
    }
  }
  return errors;
}

/**
 * getRiskFactors — trả factors của 1 assetClass; class lạ → throw
 * ValidateError unknownClass (G2/G3 sẽ catch và hiển thị "chưa mapping").
 */
export function getRiskFactors(assetClass: string): RiskFactorWeight[] {
  const factors = RISK_MAPPING[assetClass];
  if (!factors || factors.length === 0) {
    throw { kind: "unknownClass", assetClass } as ValidateError;
  }
  return factors;
}

/** Danh sách class đã mapping (để UI/G2 hiển thị coverage) */
export function mappedAssetClasses(): string[] {
  return Object.keys(RISK_MAPPING);
}
