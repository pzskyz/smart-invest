// Sharpe khi biến động ≈ 0 → null (không phải số khổng lồ). Thấy thật: my-allocation
// perClass tiền gửi sharpe = 4.87e12 (volatility ~2e-15).
import { describe, expect, it } from "vitest";
import { join } from "node:path";
import type { PriceSeries } from "@smart-invest/shared";
import { SHARPE_MIN_VOLATILITY, loadCsvDir, runBacktest, runTemplateBacktests } from "../src/index.js";

function series(ticker: string, closes: number[]): PriceSeries {
  return {
    ticker,
    rows: closes.map((c, i) => ({
      date: new Date(Date.UTC(2022, 0, 3 + i)).toISOString().slice(0, 10),
      ticker,
      close: c,
      open: c,
      high: c,
      low: c,
      volume: 0,
    })),
  };
}
const N = 60;
const run = (closes: number[]) =>
  runBacktest(
    {
      assetMap: { a: "A" },
      allocations: [{ assetClass: "a", weight: 1 }],
      rebalance: { frequency: "none" },
      fees: { rate: 0 },
      period: { startDate: "2022-01-03", endDate: new Date(Date.UTC(2022, 0, 3 + N - 1)).toISOString().slice(0, 10) },
      initialCapital: 1_000_000,
    },
    new Map([["A", series("A", closes)]]),
  );

describe("Sharpe khi biến động ≈ 0", () => {
  it("giá đứng yên → volatility = 0 → sharpe null", () => {
    const r = run(Array.from({ length: N }, () => 100));
    expect(r.volatility).toBeLessThan(SHARPE_MIN_VOLATILITY);
    expect(r.sharpe).toBeNull();
  });

  it("lãi kép đều từng ngày (kiểu tiền gửi) → volatility ~1e-15 → sharpe null, không phải số khổng lồ", () => {
    const daily = Math.pow(1.06, 1 / 365);
    const r = run(Array.from({ length: N }, (_, i) => 100 * Math.pow(daily, i)));
    expect(r.volatility).toBeLessThan(SHARPE_MIN_VOLATILITY);
    expect(r.sharpe).toBeNull();
  });

  it("biên: chuỗi có biến động thật → sharpe là số hữu hạn", () => {
    const r = run(Array.from({ length: N }, (_, i) => 100 + i * 0.5 + (i % 2 === 0 ? 1 : -1)));
    expect(r.volatility).toBeGreaterThanOrEqual(SHARPE_MIN_VOLATILITY);
    expect(typeof r.sharpe).toBe("number");
    expect(Number.isFinite(r.sharpe as number)).toBe(true);
  });

  it("dataset thật: lớp tiền gửi của template J2 có sharpe null, các lớp còn lại là số", async () => {
    const dir = join(process.cwd(), "..", "..", "research", "data");
    const data = await loadCsvDir(dir, ["vnindex.csv", "sp500.csv", "gold_gc.csv", "usdvnd.csv", "btc_usd.csv"]);
    const t = runTemplateBacktests(data)[0]!;
    const byClass = new Map(t.perClass.map((c) => [c.assetClass, c.metrics.sharpe]));
    expect(byClass.get("tien_gui")).toBeNull();
    for (const [ac, s] of byClass) {
      if (ac !== "tien_gui") expect(typeof s, ac).toBe("number");
    }
  });
});
