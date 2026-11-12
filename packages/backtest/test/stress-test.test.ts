// Test engine stress-test (B3-N27 — G3): sensitivity empirical từ dataset,
// impact đúng số, ngưỡng scenario, graceful.
import { describe, expect, it } from "vitest";
import {
  computeStressTest,
  marketSensitivityFromSeries,
  type StressClassAllocation,
} from "../src/index.js";
import type { PriceSeries } from "@smart-invest/shared";

// Sinh chuỗi giá giả với std daily return chuẩn ~1.2% (giống VN-Index thật)
function fakeSeriesWithStd(ticker: string, dailyStd: number, n = 300): PriceSeries {
  const rows = [];
  let price = 1000;
  // PRNG deterministic
  let s = 42 >>> 0;
  const rng = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
  for (let i = 0; i < n; i++) {
    // Box-Muller xấp xỉ: (rng+rng+rng-1.5) → phân bố gần chuẩn
    const shock = ((rng() + rng() + rng() - 1.5) / 1.5) * dailyStd;
    price = Math.max(0.01, price * (1 + shock));
    rows.push({
      date: new Date(Date.UTC(2020, 0, 2 + i)).toISOString().slice(0, 10),
      ticker,
      close: Number(price.toFixed(4)),
      open: price,
      high: price,
      low: price,
      volume: 0,
    });
  }
  return { ticker, rows };
}

describe("marketSensitivityFromSeries (B3-N27 — G3)", () => {
  it("sensitivity = std daily return / 25 — dương, tỉ lệ thuận với độ biến động", () => {
    const ds = new Map<string, PriceSeries>();
    ds.set("VNINDEX", fakeSeriesWithStd("VNINDEX", 0.012));
    const sens = marketSensitivityFromSeries(ds);
    // std thực tế ~1.2% → sens ~0.012/25 ≈ 0.00048 dạng thập phân/điểm
    expect(sens).toBeGreaterThan(0);
    expect(sens).toBeLessThan(0.01);

    // Biến động gấp đôi → sensitivity gấp đôi
    const ds2 = new Map<string, PriceSeries>();
    ds2.set("VNINDEX", fakeSeriesWithStd("VNINDEX", 0.024));
    const sens2 = marketSensitivityFromSeries(ds2);
    expect(sens2).toBeGreaterThan(sens);
  });

  it("dataset thiếu/trống → 0 (graceful)", () => {
    expect(marketSensitivityFromSeries(new Map())).toBe(0);
    const empty = new Map<string, PriceSeries>();
    empty.set("VNINDEX", { ticker: "VNINDEX", rows: [] });
    expect(marketSensitivityFromSeries(empty)).toBe(0);
  });
});

describe("computeStressTest — G3 engine (B3-N27)", () => {
  const allocs: StressClassAllocation[] = [
    { assetClass: "securities", amount: 600 }, // market exposure 0.36
    { assetClass: "debt", amount: 400 }, // credit 0.24, macro 0.16
  ];

  it("impact đúng số với sensitivity cố định: −Δ × sens × exposure", () => {
    const ds = new Map<string, PriceSeries>();
    ds.set("VNINDEX", fakeSeriesWithStd("VNINDEX", 0.012));
    const sens = marketSensitivityFromSeries(ds);

    const r = computeStressTest(allocs, { market: 50, macro: 40, sentiment: 30 }, ds);
    const market = r.scenarios.find((s) => s.pillar === "market")!;
    // Δ=20, exposure market = 0.36 → impact = −20 × sens × 0.36
    expect(market.portfolioImpact).toBeCloseTo(-20 * sens * 0.36, 9);
    expect(market.stressedScore).toBe(70);
    expect(market.currentScore).toBe(50);
    expect(market.empirical).toBe(true);
  });

  it("trụ đã ≥70 → không sinh scenario (không stress ngược)", () => {
    const ds = new Map<string, PriceSeries>();
    ds.set("VNINDEX", fakeSeriesWithStd("VNINDEX", 0.012));
    const r = computeStressTest(allocs, { market: 85, macro: 40, sentiment: 30 }, ds);
    expect(r.scenarios.find((s) => s.pillar === "market")).toBeUndefined();
    expect(r.scenarios.length).toBe(2); // macro + sentiment
  });

  it("macro/sentiment/credit → empirical=false (conservative, giả định tham chiếu)", () => {
    const ds = new Map<string, PriceSeries>();
    ds.set("VNINDEX", fakeSeriesWithStd("VNINDEX", 0.012));
    const r = computeStressTest(allocs, { market: 50, macro: 40, sentiment: 30 }, ds);
    for (const s of r.scenarios) {
      if (s.pillar === "market") expect(s.empirical).toBe(true);
      else {
        expect(s.empirical).toBe(false);
        expect(s.message).toContain("conservative");
      }
    }
  });

  it("sort: trụ sụt nhiều nhất trước; disclaimer KHÔNG tư vấn", () => {
    const ds = new Map<string, PriceSeries>();
    ds.set("VNINDEX", fakeSeriesWithStd("VNINDEX", 0.012));
    const r = computeStressTest(allocs, { market: 50, macro: 30, sentiment: 30 }, ds);
    for (let i = 1; i < r.scenarios.length; i++) {
      expect(r.scenarios[i - 1].portfolioImpact).toBeLessThanOrEqual(
        r.scenarios[i].portfolioImpact,
      );
    }
    expect(r.disclaimer).toContain("KHÔNG phải tư vấn mua/bán đầu tư");
  });

  it("allocations rỗng / amount 0 → scenarios rỗng graceful", () => {
    const ds = new Map<string, PriceSeries>();
    ds.set("VNINDEX", fakeSeriesWithStd("VNINDEX", 0.012));
    const r = computeStressTest([], { market: 50, macro: 40, sentiment: 30 }, ds);
    expect(r.scenarios).toEqual([]);
    const r0 = computeStressTest(
      [{ assetClass: "securities", amount: 0 }],
      { market: 50, macro: 40, sentiment: 30 },
      ds,
    );
    expect(r0.scenarios).toEqual([]);
  });

  it("exposure qua RISK_MAPPING đúng: securities 60% → market exposure 0.36", () => {
    const ds = new Map<string, PriceSeries>();
    ds.set("VNINDEX", fakeSeriesWithStd("VNINDEX", 0.012));
    // Dùng scenario check message chứa exposure trụ đúng
    const r = computeStressTest(allocs, { market: 50, macro: 40, sentiment: 30 }, ds);
    const market = r.scenarios.find((s) => s.pillar === "market")!;
    expect(market.message).toContain("exposure trụ 36%");
  });
});
