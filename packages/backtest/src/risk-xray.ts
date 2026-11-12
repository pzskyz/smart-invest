/**
 * B3-N25 — G2 phần 1: Engine X-Ray chồng lấn rủi ro (N2/Bộ G — "hào phòng").
 *
 * Input: phân bổ danh mục THEO CLASS (tổng giá trị mỗi assetClass). Dùng
 * RISK_MAPPING (B3-N24) để quy mỗi class sang các trụ risk factor →
 * composite exposure per factor (0–1) + amountEquivalent.
 *
 * Output:
 *   - byFactor: [{factor, exposure, amountEquivalent}] — exposure = Σ
 *     classWeight × classAmount / totalAmount;
 *   - overlapWarnings: exposure ≥ 0.6 → "~x% danh mục cùng nhạy [factor]"
 *     (chỉ mô tả — KHÔNG khuyến nghị mua/bán);
 *   - diversificationScore 0–100: 100 = exposure dàn đều 5 trụ (1 − HHI ×
 *     số trụ chuẩn hóa).
 *
 * KHÔNG đụng composite GRI hiện hành (plan v0.6 giữ nguyên) — engine này
 * chỉ mô tả phân bổ rủi ro hiện tại của danh mục.
 */

import { getRiskFactors } from "./risk-mapping.js";

export interface ClassAllocation {
  assetClass: string;
  amount: number;
}

export interface FactorExposure {
  factor: string;
  /** 0–1 — Σ classWeight × classAmount / totalAmount */
  exposure: number;
  /** exposure × totalAmount (VND tương đương) */
  amountEquivalent: number;
}

export interface OverlapWarning {
  factor: string;
  /** 0–1 */
  exposure: number;
  /** "~x% danh mục cùng nhạy [factor]" — chỉ mô tả, không khuyến nghị */
  message: string;
}

export interface RiskXrayResult {
  totalAmount: number;
  byFactor: FactorExposure[];
  overlapWarnings: OverlapWarning[];
  /** 0–100 — 100 = đều 5 trụ */
  diversificationScore: number;
}

/** Số trụ GRI chuẩn — dùng normalize HHI cho diversificationScore */
const PILLAR_COUNT = 5;
const OVERLAP_THRESHOLD = 0.6;

/**
 * X-Ray danh mục: quy classAllocations sang trụ factor qua RISK_MAPPING.
 * Class lạ → throw (getRiskFactors). amount ≤ 0 bỏ qua; tổng 0 → result rỗng.
 */
export function computeRiskXray(
  classAllocations: ClassAllocation[],
): RiskXrayResult {
  const valid = classAllocations.filter((c) => c.amount > 0);
  const totalAmount = valid.reduce((s, c) => s + c.amount, 0);
  if (valid.length === 0 || totalAmount <= 0) {
    return {
      totalAmount: 0,
      byFactor: [],
      overlapWarnings: [],
      diversificationScore: 0,
    };
  }

  // Composite exposure per factor
  const byFactor = new Map<string, number>();
  for (const { assetClass, amount } of valid) {
    const factors = getRiskFactors(assetClass); // class lạ → throw
    for (const { factor, weight } of factors) {
      const contribution = (weight * amount) / totalAmount;
      byFactor.set(factor, (byFactor.get(factor) ?? 0) + contribution);
    }
  }

  const byFactorList: FactorExposure[] = Array.from(byFactor.entries())
    .map(([factor, exposure]) => ({
      factor,
      exposure,
      amountEquivalent: exposure * totalAmount,
    }))
    .sort((a, b) => b.exposure - a.exposure);

  const overlapWarnings: OverlapWarning[] = byFactorList
    .filter((f) => f.exposure >= OVERLAP_THRESHOLD)
    .map((f) => ({
      factor: f.factor,
      exposure: f.exposure,
      message: `~${Math.round(f.exposure * 100)}% danh mục cùng nhạy trụ ${f.factor} (giá trị tương đương ${f.amountEquivalent.toFixed(0)})`,
    }));

  // DiversificationScore: 1 − HHI, chuẩn hóa 0–100 với 5 trụ
  // HHI = Σ exposure² (0..1). Đều 5 trụ → HHI = 0.2 → score 100.
  // 1 trụ 100% → HHI = 1 → score 0.
  const hhi = byFactorList.reduce((s, f) => s + f.exposure * f.exposure, 0);
  const diversificationScore = Math.max(
    0,
    Math.min(100, Math.round(((1 - hhi) / (1 - 1 / PILLAR_COUNT)) * 100)),
  );

  return {
    totalAmount,
    byFactor: byFactorList,
    overlapWarnings,
    diversificationScore,
  };
}
