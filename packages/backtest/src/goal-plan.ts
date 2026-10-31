import type {
  Allocation,
  GoalInput,
  GoalResult,
  PriceSeries,
} from "@smart-invest/shared";

// ── Disclaimer (AC3) ────────────────────────────────────────

export const GOAL_DISCLAIMER =
  "Mô phỏng dựa trên dữ liệu lịch sử — kết quả tham khảo, không phải cam kết hay tư vấn đầu tư.";

// ── Constants ───────────────────────────────────────────────

const TRADING_DAYS_PER_YEAR = 252;
const DEFAULT_SCENARIOS = 1000;

// ── Daily returns from PriceSeries ──────────────────────────

// computeDailyReturns không dùng trực tiếp — computePortfolioDailyReturns tính
// lợi suất danh mục có trọng số từ priceData. Giữ hàm riêng phòng sau cần per-asset.

// ───────────────────────────────────────────────────────────

/**
 * Tính lợi suất daily có trọng số cho 1 dải phân bổ.
 * Mỗi ngày: return_portfolio = Σ(weight_i × return_i) nếu cả asset có giá.
 */
function computePortfolioDailyReturns(
  allocations: Allocation[],
  priceData: Map<string, PriceSeries>,
  assetMap: Record<string, string>,
  dates: string[],
): number[] {
  // Map assetClass → giá theo date
  const priceMaps = new Map<string, Map<string, number>>();
  for (const alloc of allocations) {
    const ticker = assetMap[alloc.assetClass] ?? alloc.assetClass;
    const series = priceData.get(ticker);
    if (!series) continue;
    const m = new Map<string, number>();
    for (const row of series.rows) {
      m.set(row.date, row.close);
    }
    priceMaps.set(alloc.assetClass, m);
  }

  const returns: number[] = [];
  for (let i = 1; i < dates.length; i++) {
    let portfolioReturn = 0;
    let totalWeight = 0;
    for (const alloc of allocations) {
      const pm = priceMaps.get(alloc.assetClass);
      if (!pm) continue;
      const prevPrice = getCloseOnOrBefore(pm, dates, i - 1);
      const currPrice = getCloseOnOrBefore(pm, dates, i);
      if (prevPrice != null && currPrice != null && prevPrice > 0) {
        portfolioReturn += alloc.weight * ((currPrice - prevPrice) / prevPrice);
        totalWeight += alloc.weight;
      }
    }
    if (totalWeight > 0) {
      returns.push(portfolioReturn / totalWeight);
    }
  }
  return returns;
}

function getCloseOnOrBefore(
  pm: Map<string, number>,
  dates: string[],
  idx: number,
): number | null {
  for (let j = idx; j >= 0; j--) {
    const p = pm.get(dates[j]);
    if (p != null) return p;
  }
  return null;
}

// ── Monte Carlo bootstrap ───────────────────────────────────

export interface MonteCarloPath {
  finalValue: number;
  maxDrawdown: number;
}

/**
 * Chạy Monte Carlo bootstrap: resample có hoàn lại từ chuỗi lợi suất daily.
 * Mỗi kịch bản: horizon × 252 phiên được sample ngẫu nhiên từ returns lịch sử.
 *
 * @param dailyReturns — chuỗi lợi suất daily lịch sử
 * @param initialCapital — vốn ban đầu
 * @param horizonYears — thời hạn (năm)
 * @param monthlyContribution — đóng góp hàng tháng (VND)
 * @param scenarios — số kịch bản (mặc định 1000)
 * @param seed — PRNG seed cho tái lập (optional)
 */
export function runMonteCarlo(
  dailyReturns: number[],
  initialCapital: number,
  horizonYears: number,
  monthlyContribution = 0,
  scenarios = DEFAULT_SCENARIOS,
  seed?: number,
): MonteCarloPath[] {
  if (dailyReturns.length === 0) {
    throw new Error("Không có dữ liệu lợi suất để bootstrap");
  }

  const rng = seed != null ? mulberry32(seed) : Math.random;
  const totalDays = Math.round(horizonYears * TRADING_DAYS_PER_YEAR);
  const contributionPerDay = monthlyContribution / 21; // ~21 ngày giao dịch/tháng
  const paths: MonteCarloPath[] = [];

  for (let s = 0; s < scenarios; s++) {
    let value = initialCapital;
    let peak = value;
    let maxDrawdown = 0;

    for (let d = 0; d < totalDays; d++) {
      // Resample có hoàn lại
      const idx = Math.floor(rng() * dailyReturns.length);
      const r = dailyReturns[idx];
      value = value * (1 + r) + contributionPerDay;
      if (value > peak) peak = value;
      const dd = (peak - value) / peak;
      if (dd > maxDrawdown) maxDrawdown = dd;
    }

    paths.push({ finalValue: value, maxDrawdown });
  }

  return paths;
}

// ── Percentiles ─────────────────────────────────────────────

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor(p * sorted.length));
  return sorted[idx];
}

// ── Goal planning ───────────────────────────────────────────

// ── GRI adjustment constants (B3-N11 — R13 AC1) ─────────────
// Cộng biến GRI hiện tại vào Monte Carlo: GRI cao (rủi ro sập gần)
// → dải kết quả P10/P50/P90 dẹt xuống theo triết lý R13.
//   griFactor   = 1 + (gri/100) × 0.5   — phóng đại volatility
//                                          (GRI 100 → vol ×1.5)
//   driftAnnual = −(gri/100) × 0.02     — shift mean lợi suất xuống
//                                          (GRI 100 → −2%/NĂM)
// drift áp vào daily = driftAnnual / 252 (phân bổ đều theo ngày giao dịch).
const GRI_VOL_FACTOR_MAX = 0.5;    // hệ số phóng đại vol tối đa khi GRI=100
const GRI_ANNUAL_DRIFT_MAX = 0.02; // drift năm tối đa (giảm) khi GRI=100

export function griVolFactor(currentGri: number): number {
  return 1 + (currentGri / 100) * GRI_VOL_FACTOR_MAX;
}

export function griDriftAnnual(currentGri: number): number {
  return -(currentGri / 100) * GRI_ANNUAL_DRIFT_MAX;
}

/** Chuyển đổi chuỗi lợi suất daily theo GRI (B3-N11):
 *  r' = mean + (r − mean) × griFactor + driftDaily
 *  Phóng đại biến động QUANH mean (demean) — nhân trực tiếp sẽ kéo cả mean
 *  lên theo, làm dải phình to chứ không dẹt xuống. Drift âm kéo mean xuống.
 *  Kết quả nghiệp vụ đúng R13: GRI cao → P10 giảm rõ nhất, P50 giảm theo
 *  drift, dải dẹt xuống. */
function applyGriAdjustment(
  dailyReturns: number[],
  currentGri: number | undefined,
): number[] {
  if (currentGri === undefined || dailyReturns.length === 0) return dailyReturns;
  const factor = griVolFactor(currentGri);
  const driftDaily = griDriftAnnual(currentGri) / TRADING_DAYS_PER_YEAR;
  const mean = dailyReturns.reduce((s, r) => s + r, 0) / dailyReturns.length;
  return dailyReturns.map((r) => mean + (r - mean) * factor + driftDaily);
}

/**
 * Chạy goal-based planning:
 * 1. Tính lợi suất daily cho dải phân bổ hiện tại
 * 2. (optional) Cộng biến GRI hiện tại — phóng đại vol + drift âm (B3-N11)
 * 3. Monte Carlo bootstrap ≥1000 kịch bản
 * 4. Tính successProbability + P10/P50/P90
 * 5. Nếu cần đảo ngược → grid search dải phân bổ gần nhất
 *
 * @param input — GoalInput
 * @param priceData — Map<ticker, PriceSeries> từ CSV loader
 * @param allocations — dải phân bổ (nếu null → grid search tìm dải gần nhất)
 * @param scenarios — số kịch bản Monte Carlo (mặc định 1000)
 * @param seed — PRNG seed cho tái lập test
 */
export function runGoalPlan(
  input: GoalInput,
  priceData: Map<string, PriceSeries>,
  allocations: Allocation[],
  scenarios = DEFAULT_SCENARIOS,
  seed?: number,
): GoalResult {
  // 1. Lấy tập hợp tất cả dates giao dịch chung
  const allDates = getAllDates(allocations, priceData, input.assetMap);

  // 2. Tính lợi suất daily của danh mục (+ cộng biến GRI nếu có)
  const rawReturns = computePortfolioDailyReturns(
    allocations,
    priceData,
    input.assetMap,
    allDates,
  );
  const dailyReturns = applyGriAdjustment(rawReturns, input.currentGri);

  // 3. Monte Carlo
  const paths = runMonteCarlo(
    dailyReturns,
    input.initialCapital,
    input.horizonYears,
    input.monthlyContribution ?? 0,
    scenarios,
    seed,
  );

  // 4. Tính percentiles
  const finalValues = paths.map((p) => p.finalValue).sort((a, b) => a - b);
  const drawdowns = paths.map((p) => p.maxDrawdown);

  const p10 = percentile(finalValues, 0.1);
  const p50 = percentile(finalValues, 0.5);
  const p90 = percentile(finalValues, 0.9);

  // 5. Success probability
  let targetAmount: number;
  if (input.targetType === "amount") {
    targetAmount = input.targetValue;
  } else {
    // targetType="return": quy đổi % return/năm → số tiền cuối
    targetAmount =
      input.initialCapital * Math.pow(1 + input.targetValue, input.horizonYears);
  }

  const successes = finalValues.filter((v) => v >= targetAmount).length;
  const successProbability = successes / scenarios;

  const avgMaxDrawdown =
    drawdowns.reduce((a, b) => a + b, 0) / drawdowns.length;

  // 6. Đảo ngược: nếu avgMaxDrawdown > tolerance → grid search dải gần nhất
  let suggested = allocations;
  if (avgMaxDrawdown > input.maxDrawdownTolerance) {
    suggested = gridSearchAllocation(
      input,
      priceData,
      scenarios,
      seed,
    );
  }

  return {
    successProbability,
    p10,
    p50,
    p90,
    suggestedAllocations: suggested,
    disclaimer: GOAL_DISCLAIMER,
    scenarios,
    avgMaxDrawdown,
  };
}

// ── Đảo ngược: grid search ──────────────────────────────────

/**
 * Grid search trên không gian phân bổ: thử các dải trọng số
 * (step 0.1) cho candidateAssetClasses → tìm dải có avgMaxDrawdown ≤ tolerance
 * và successProbability cao nhất.
 *
 * Chỉ hỗ trợ 2–3 asset class (grid 0.1 với nhiều class sẽ nổ tổ hợp).
 */
function gridSearchAllocation(
  input: GoalInput,
  priceData: Map<string, PriceSeries>,
  scenarios: number,
  seed?: number,
): Allocation[] {
  const classes = input.candidateAssetClasses;
  if (classes.length < 2 || classes.length > 3) {
    // Fallback: 60/40 của 2 class đầu hoặc trả về all-equal
    if (classes.length >= 2) {
      return [
        { assetClass: classes[0], weight: 0.6 },
        { assetClass: classes[1], weight: 0.4 },
      ];
    }
    return classes.map((c) => ({ assetClass: c, weight: 1 / classes.length }));
  }

  const step = 0.1;
  let best: Allocation[] | null = null;
  let bestScore = -1; // successProbability khi drawdown ≤ tolerance

  if (classes.length === 2) {
    for (let w = 0; w <= 1.0 + 1e-9; w += step) {
      const allocs = [
        { assetClass: classes[0], weight: roundWeight(w) },
        { assetClass: classes[1], weight: roundWeight(1 - w) },
      ];
      const score = evalAllocation(allocs, input, priceData, scenarios, seed);
      if (score != null && score > bestScore) {
        bestScore = score;
        best = allocs;
      }
    }
  } else {
    // 3 classes
    for (let w0 = 0; w0 <= 1.0 + 1e-9; w0 += step) {
      for (let w1 = 0; w1 <= 1.0 - w0 + 1e-9; w1 += step) {
        const w2 = roundWeight(1 - w0 - w1);
        if (w2 < -1e-9) continue;
        const allocs = [
          { assetClass: classes[0], weight: roundWeight(w0) },
          { assetClass: classes[1], weight: roundWeight(w1) },
          { assetClass: classes[2], weight: w2 },
        ];
        const score = evalAllocation(allocs, input, priceData, scenarios, seed);
        if (score != null && score > bestScore) {
          bestScore = score;
          best = allocs;
        }
      }
    }
  }

  return best ?? classes.map((c) => ({ assetClass: c, weight: 1 / classes.length }));
}

/**
 * Đánh giá 1 dải phân bổ: chạy Monte Carlo → trả successProbability
 * nếu avgMaxDrawdown ≤ tolerance, ngược lại trả null.
 */
function evalAllocation(
  allocs: Allocation[],
  input: GoalInput,
  priceData: Map<string, PriceSeries>,
  scenarios: number,
  seed?: number,
): number | null {
  const allDates = getAllDates(allocs, priceData, input.assetMap);
  const dailyReturns = computePortfolioDailyReturns(allocs, priceData, input.assetMap, allDates);
  if (dailyReturns.length === 0) return null;

  const paths = runMonteCarlo(
    dailyReturns,
    input.initialCapital,
    input.horizonYears,
    input.monthlyContribution ?? 0,
    scenarios,
    seed,
  );

  const drawdowns = paths.map((p) => p.maxDrawdown);
  const avgDD = drawdowns.reduce((a, b) => a + b, 0) / drawdowns.length;

  if (avgDD > input.maxDrawdownTolerance) return null;

  // Tính successProbability
  let targetAmount: number;
  if (input.targetType === "amount") {
    targetAmount = input.targetValue;
  } else {
    targetAmount =
      input.initialCapital * Math.pow(1 + input.targetValue, input.horizonYears);
  }
  const successes = paths.filter((p) => p.finalValue >= targetAmount).length;
  return successes / scenarios;
}

// ── Helpers ─────────────────────────────────────────────────

function getAllDates(
  allocations: Allocation[],
  priceData: Map<string, PriceSeries>,
  assetMap: Record<string, string>,
): string[] {
  const dateSet = new Set<string>();
  for (const alloc of allocations) {
    const ticker = assetMap[alloc.assetClass] ?? alloc.assetClass;
    const series = priceData.get(ticker);
    if (!series) continue;
    for (const row of series.rows) {
      dateSet.add(row.date);
    }
  }
  return Array.from(dateSet).sort();
}

function roundWeight(w: number): number {
  return Math.round(w * 100) / 100;
}

/**
 * Mulberry32 PRNG — deterministic cho seed, tái lập được.
 */
function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
