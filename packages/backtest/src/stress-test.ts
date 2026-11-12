/**
 * B3-N27 — G3: Stress test danh mục theo trụ GRI (N2/Bộ G — WP cuối Bộ G).
 *
 * Input: classAllocations + pillarScores (market/macro/sentiment — đọc từ
 * gri_daily.csv) + serieses (để dẫn xuất sensitivity EMPIRICALLY — pattern
 * Q09: không tay-air).
 *
 * SENSITIVITY DẪN XUẤT TỪ BẰNG CHỨNG BACKTEST THẬT (ghi nguồn):
 *   - Market factor trong gri-backtest là z-score của −daily_return VN-Index
 *     × 25 (clamp 0–100). Quan hệ tuyến tính: return ≈ mean − z × std, với
 *     z = (marketRaw − 50) / 25.
 *   - → Mỗi điểm marketRaw tăng ≈ VN-Index giảm std/25 (%/điểm), std = độ
 *     lệch chuẩn daily return của VNINDEX trong dataset 5 năm — tính TỪ DATA
 *     THẬT (không tay-air).
 *   - Macro/Sentiment/Credit/Geopolitical: KHÔNG có reference asset trực tiếp
 *     trong dataset → dùng giá trị market (conservative — đánh dấu rõ:
 *     "giả định tham chiếu plan v0.6, conservative").
 *
 * Impact %: −(stressedScore − currentScore) × sensitivity × exposure.
 * Âm = sụt giảm danh mục dự kiến.
 *
 * KHÔNG đụng composite GRI hiện hành (plan v0.6) — chỉ mô tả scenario.
 */

import { getRiskFactors } from "./risk-mapping.js";
import type { PriceSeries } from "@smart-invest/shared";

export interface ClassAllocation {
  assetClass: string;
  amount: number;
}

export interface PillarScores {
  market: number;
  macro: number;
  sentiment: number;
}

export interface StressScenario {
  pillar: string;
  currentScore: number;
  stressedScore: number;
  /** % danh mục dự kiến — ÂM = sụt giảm */
  portfolioImpact: number;
  /** True nếu sensitivity là empirical từ dataset; false = conservative reference */
  empirical: boolean;
  message: string;
}

export interface StressTestResult {
  scenarios: StressScenario[];
  disclaimer: string;
}

export const STRESS_DISCLAIMER =
  "Mô phỏng dựa trên dữ liệu lịch sử — tham khảo, KHÔNG phải tư vấn mua/bán đầu tư.";

const Z_SCALE = 25; // market factor = clamp(50 + z × 25)

/**
 * Dẫn xuất sensitivity (%/điểm) của trụ MARKET từ data thật: std của daily
 * return VNINDEX trong dataset ÷ 25 (z-scale). Export cho test.
 */
export function marketSensitivityFromSeries(
  serieses: Map<string, PriceSeries>,
  referenceTicker = "VNINDEX",
): number {
  const s = serieses.get(referenceTicker);
  if (!s || s.rows.length < 2) return 0;
  const rets: number[] = [];
  for (let i = 1; i < s.rows.length; i++) {
    const prev = s.rows[i - 1].close;
    const cur = s.rows[i].close;
    if (prev > 0) rets.push((cur - prev) / prev);
  }
  if (rets.length === 0) return 0;
  const mean = rets.reduce((x, y) => x + y, 0) / rets.length;
  const varSum = rets.reduce((s2, v) => s2 + (v - mean) ** 2, 0);
  const std = Math.sqrt(varSum / rets.length);
  return std / Z_SCALE; // %/điểm (dạng thập phân: 0.05 = 5% trên 25 điểm... thực ra std dạng thập phân)
}

/**
 * Stress test danh mục: cho mỗi trụ có pillarScores — scenario "trụ lên 70"
 * (mức RED sát ngưỡng) → portfolioImpact % = −Δscore × sensitivity × exposure.
 */
export function computeStressTest(
  classAllocations: Array<{ assetClass: string; amount: number }>,
  pillarScores: PillarScores,
  serieses: Map<string, PriceSeries>,
): StressTestResult {
  // total amount + exposure per pillar (qua RISK_MAPPING B3-N24)
  const valid = classAllocations.filter((c) => c.amount > 0);
  const totalAmount = valid.reduce((s, c) => s + c.amount, 0);
  if (valid.length === 0 || totalAmount <= 0) {
    return { scenarios: [], disclaimer: STRESS_DISCLAIMER };
  }

  const pillarExposure = new Map<string, number>();
  for (const { assetClass, amount } of valid) {
    for (const f of getRiskFactors(assetClass)) {
      pillarExposure.set(
        f.factor,
        (pillarExposure.get(f.factor) ?? 0) + (f.weight * amount) / totalAmount,
      );
    }
  }

  const marketSens = marketSensitivityFromSeries(serieses);
  const scenarios: StressScenario[] = [];
  const STRESSED = 70; // mức RED sát ngưỡng (76 là RED cao — 70 sát ngưỡng RED)

  for (const [pillar, current] of Object.entries(pillarScores)) {
    const exposure = pillarExposure.get(pillar) ?? 0;
    const stressed = Math.min(100, Math.max(STRESSED, current));
    const delta = stressed - current;
    if (delta <= 0) continue; // trụ đã ≥70 — không stress thêm

    const empirical = pillar === "market" && marketSens > 0;
    const sensitivity = empirical ? marketSens : marketSens > 0 ? marketSens : 0.05; // conservative fallback 5%/25đ ≈ 0.2%/điểm
    // impact % danh mục = −Δ × sensitivity (%/điểm) × exposure (0–1)
    const impact = -delta * sensitivity * exposure;
    const empiricalNote = empirical
      ? "sensitivity empirical từ std daily return VNINDEX dataset 5 năm"
      : "conservative — giả định tham chiếu sensitivity trụ Market (plan v0.6, data không đủ dẫn xuất trực tiếp)";

    scenarios.push({
      pillar,
      currentScore: current,
      stressedScore: stressed,
      portfolioImpact: impact,
      empirical,
      message: `Trụ ${pillar} lên ${stressed} (từ ${current}) → danh mục dự kiến ${impact >= 0 ? "+" : ""}${(impact * 100).toFixed(1)}% — exposure trụ ${(exposure * 100).toFixed(0)}%. [${empiricalNote}]`,
    });
  }

  scenarios.sort((a, b) => a.portfolioImpact - b.portfolioImpact); // sụt nhiều nhất trước
  return { scenarios, disclaimer: STRESS_DISCLAIMER };
}
