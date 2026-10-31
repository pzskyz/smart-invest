import { describe, it, expect } from "vitest";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadCsvDir, runGoalPlan, runMonteCarlo, griVolFactor, griDriftAnnual, GOAL_DISCLAIMER } from "../src/index.js";
import type { GoalInput, Allocation, PriceSeries } from "@smart-invest/shared";

const __dirname = dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = join(__dirname, "fixtures");

async function loadFixtures(): Promise<Map<string, PriceSeries>> {
  return loadCsvDir(FIXTURES_DIR, ["asset_a.csv", "asset_b.csv"]);
}

const testGoalInput: GoalInput = {
  targetType: "return",
  targetValue: 0.10, // 10%/năm
  horizonYears: 2,
  maxDrawdownTolerance: 0.15,
  initialCapital: 1_000_000,
  monthlyContribution: 0,
  assetMap: { asset_a: "ASSET_A", asset_b: "ASSET_B" },
  candidateAssetClasses: ["asset_a", "asset_b"],
};

const testAllocations: Allocation[] = [
  { assetClass: "asset_a", weight: 0.6 },
  { assetClass: "asset_b", weight: 0.4 },
];

// ── Monte Carlo ─────────────────────────────────────────────

describe("runMonteCarlo", () => {
  it("trả đúng số kịch bản", () => {
    const returns = [0.001, -0.002, 0.003, -0.001, 0.002, 0.001, -0.001, 0.004];
    const paths = runMonteCarlo(returns, 1_000_000, 1, 0, 500, 42);
    expect(paths.length).toBe(500);
  });

  it("AC1: ≥1000 kịch bản mặc định", () => {
    const returns = [0.001, -0.002, 0.003, -0.001, 0.002];
    const paths = runMonteCarlo(returns, 1_000_000, 1, 0, 1000, 42);
    expect(paths.length).toBeGreaterThanOrEqual(1000);
  });

  it("seed tái lập — cùng seed trả cùng kết quả", () => {
    const returns = [0.001, -0.002, 0.003, -0.001, 0.002, 0.001, -0.001, 0.004];
    const p1 = runMonteCarlo(returns, 1_000_000, 2, 0, 200, 42);
    const p2 = runMonteCarlo(returns, 1_000_000, 2, 0, 200, 42);
    for (let i = 0; i < p1.length; i++) {
      expect(p2[i].finalValue).toBeCloseTo(p1[i].finalValue, 2);
      expect(p2[i].maxDrawdown).toBeCloseTo(p1[i].maxDrawdown, 4);
    }
  });

  it("mỗi path có finalValue và maxDrawdown hợp lệ", () => {
    const returns = [0.001, -0.002, 0.003, -0.001, 0.002];
    const paths = runMonteCarlo(returns, 1_000_000, 1, 0, 100, 42);
    for (const p of paths) {
      expect(Number.isFinite(p.finalValue)).toBe(true);
      expect(Number.isFinite(p.maxDrawdown)).toBe(true);
      expect(p.finalValue).toBeGreaterThan(0);
      expect(p.maxDrawdown).toBeGreaterThanOrEqual(0);
      expect(p.maxDrawdown).toBeLessThanOrEqual(1);
    }
  });
});

// ── runGoalPlan ─────────────────────────────────────────────

describe("runGoalPlan — cơ bản", () => {
  it("AC1: trả successProbability + P10/P50/P90", async () => {
    const data = await loadFixtures();
    const result = runGoalPlan(testGoalInput, data, testAllocations, 1000, 42);
    expect(typeof result.successProbability).toBe("number");
    expect(result.successProbability).toBeGreaterThanOrEqual(0);
    expect(result.successProbability).toBeLessThanOrEqual(1);
    expect(typeof result.p10).toBe("number");
    expect(typeof result.p50).toBe("number");
    expect(typeof result.p90).toBe("number");
    expect(result.p10).toBeLessThanOrEqual(result.p50);
    expect(result.p50).toBeLessThanOrEqual(result.p90);
  });

  it("AC2: đảo ngược — khi drawdown > tolerance, đề xuất dải gần nhất", async () => {
    const data = await loadFixtures();
    // Tolerance rất thấp (1%) → chắc chắn vượt → grid search phải chạy
    const input: GoalInput = {
      ...testGoalInput,
      maxDrawdownTolerance: 0.001,
    };
    const result = runGoalPlan(input, data, testAllocations, 500, 42);
    expect(result.suggestedAllocations.length).toBeGreaterThan(0);
    // Tổng trọng số = 1 (cho phép sai số làm tròn)
    const total = result.suggestedAllocations.reduce(
      (sum, a) => sum + a.weight,
      0,
    );
    expect(total).toBeCloseTo(1, 1);
  });

  it("AC2: khi drawdown ≤ tolerance, giữ nguyên dải ban đầu", async () => {
    const data = await loadFixtures();
    const input: GoalInput = {
      ...testGoalInput,
      maxDrawdownTolerance: 0.99, // rất cao → không cần đảo
    };
    const result = runGoalPlan(input, data, testAllocations, 500, 42);
    expect(result.suggestedAllocations).toEqual(testAllocations);
  });

  it("AC3: disclaimer bắt buộc trong GoalResult", async () => {
    const data = await loadFixtures();
    const result = runGoalPlan(testGoalInput, data, testAllocations, 500, 42);
    expect(result.disclaimer).toBe(GOAL_DISCLAIMER);
    expect(result.disclaimer).toContain("không phải cam kết");
    expect(result.disclaimer).toContain("tư vấn đầu tư");
  });

  it("trả số kịch bản đã chạy", async () => {
    const data = await loadFixtures();
    const result = runGoalPlan(testGoalInput, data, testAllocations, 750, 42);
    expect(result.scenarios).toBe(750);
  });

  it("avgMaxDrawdown hợp lệ", async () => {
    const data = await loadFixtures();
    const result = runGoalPlan(testGoalInput, data, testAllocations, 500, 42);
    expect(result.avgMaxDrawdown).toBeGreaterThanOrEqual(0);
    expect(result.avgMaxDrawdown).toBeLessThanOrEqual(1);
  });
});

// ── Snapshot tái lập (AC4) ──────────────────────────────────

describe("AC4 — snapshot tái lập", () => {
  it("chạy 2 lần cùng seed → kết quả giống hệt", async () => {
    const data = await loadFixtures();
    const r1 = runGoalPlan(testGoalInput, data, testAllocations, 500, 42);
    const r2 = runGoalPlan(testGoalInput, data, testAllocations, 500, 42);
    expect(r2.successProbability).toBe(r1.successProbability);
    expect(r2.p10).toBe(r1.p10);
    expect(r2.p50).toBe(r1.p50);
    expect(r2.p90).toBe(r1.p90);
    expect(r2.avgMaxDrawdown).toBe(r1.avgMaxDrawdown);
  });
});

// ── targetType="amount" ──────────────────────────────────────

describe("targetType='amount'", () => {
  it("tính successProbability so với số tiền cụ thể", async () => {
    const data = await loadFixtures();
    const input: GoalInput = {
      ...testGoalInput,
      targetType: "amount",
      targetValue: 1_200_000, // 1.2M VND sau 2 năm
    };
    const result = runGoalPlan(input, data, testAllocations, 500, 42);
    expect(result.successProbability).toBeGreaterThanOrEqual(0);
    expect(result.successProbability).toBeLessThanOrEqual(1);
  });
});

// ── P10/P50/P90 logic (AC4) ─────────────────────────────────

describe("P10/P50/P90 logic", () => {
  it("P10 ≤ P50 ≤ P90 luôn đúng", async () => {
    const data = await loadFixtures();
    // Chạy nhiều seed khác nhau
    for (const seed of [1, 42, 100, 999]) {
      const result = runGoalPlan(testGoalInput, data, testAllocations, 500, seed);
      expect(result.p10).toBeLessThanOrEqual(result.p50);
      expect(result.p50).toBeLessThanOrEqual(result.p90);
    }
  });
});

// ── Dữ liệu thật 3 năm ──────────────────────────────────────

describe("dữ liệu thật research/data/", () => {
  const researchDir = join(__dirname, "..", "..", "..", "research", "data");

  it("Monte Carlo trên VIX + GC=F thật", async () => {
    let data: Map<string, PriceSeries>;
    try {
      data = await loadCsvDir(researchDir, ["vix.csv", "gold_gc.csv"]);
    } catch {
      console.log("Skip: research/data/ không khả dụng");
      return;
    }
    const vix = data.get("VIX");
    const gold = data.get("GC=F");
    if (!vix || !gold) {
      console.log("Skip: thiếu VIX hoặc GC=F");
      return;
    }

    const goalInput: GoalInput = {
      targetType: "return",
      targetValue: 0.08,
      horizonYears: 3,
      maxDrawdownTolerance: 0.20,
      initialCapital: 100_000_000,
      monthlyContribution: 1_000_000,
      assetMap: { vix: "VIX", gold: "GC=F" },
      candidateAssetClasses: ["vix", "gold"],
    };
    const allocs = [
      { assetClass: "vix", weight: 0.3 },
      { assetClass: "gold", weight: 0.7 },
    ];
    const result = runGoalPlan(goalInput, data, allocs, 1000, 42);
    expect(result.scenarios).toBe(1000);
    expect(result.p10).toBeLessThanOrEqual(result.p50);
    expect(result.p50).toBeLessThanOrEqual(result.p90);
    expect(result.disclaimer).toBe(GOAL_DISCLAIMER);
  });
});

// ── GRI cộng biến (B3-N11 — R13 AC1) ────────────────────────

describe("GRI cộng biến vào Monte Carlo (B3-N11)", () => {
  it("công thức hệ số: GRI 100 → vol ×1.5, drift −2%/năm; GRI 0 → không đổi", () => {
    expect(griVolFactor(100)).toBeCloseTo(1.5);
    expect(griDriftAnnual(100)).toBeCloseTo(-0.02);
    expect(griVolFactor(0)).toBeCloseTo(1.0);
    expect(griDriftAnnual(0)).toBeCloseTo(0);
    expect(griVolFactor(80)).toBeCloseTo(1.4);
    expect(griDriftAnnual(80)).toBeCloseTo(-0.016);
  });

  it("AC1 backward compat: currentGri undefined → output GIỐNG HỆT không truyền", async () => {
    const data = await loadFixtures();
    const withoutField = runGoalPlan(testGoalInput, data, testAllocations, 500, 42);
    const explicitUndefined = runGoalPlan(
      { ...testGoalInput, currentGri: undefined },
      data,
      testAllocations,
      500,
      42,
    );
    expect(explicitUndefined.p10).toBe(withoutField.p10);
    expect(explicitUndefined.p50).toBe(withoutField.p50);
    expect(explicitUndefined.p90).toBe(withoutField.p90);
    expect(explicitUndefined.successProbability).toBe(withoutField.successProbability);
  });

  it("AC1: GRI cao (80) → P10/P50 GIẢM so với GRI 0 cùng seed (dải dẹt xuống)", async () => {
    const data = await loadFixtures();
    const baseline = runGoalPlan(
      { ...testGoalInput, currentGri: 0 },
      data,
      testAllocations,
      1000,
      42,
    );
    const stressed = runGoalPlan(
      { ...testGoalInput, currentGri: 80 },
      data,
      testAllocations,
      1000,
      42,
    );
    // P10 giảm rõ nhất, P50 cũng giảm
    expect(stressed.p10).toBeLessThan(baseline.p10);
    expect(stressed.p50).toBeLessThan(baseline.p50);
  });
});
