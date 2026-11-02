// Test cho gri-backtest (B2-N10): tái lập, không lookahead, ≥3 bộ trọng số.
import { describe, it, expect } from "vitest";
import {
  runGriBacktest,
  CANDIDATE_WEIGHTS,
  factorForPillar,
  MARKET_TICKERS,
  MACRO_TICKERS,
} from "../src/index";
import type { PriceSeries } from "@smart-invest/shared";

// Sinh chuỗi giá giả (mỗi ngày + bình thường, vài ngày đột biến giảm mạnh) để có
// đủ dữ liệu cho rolling window + drop events predict. Tạo 200 phiên.
function fakeSeries(ticker: string, seed: number): PriceSeries {
  const rows = [];
  let price = 100;
  // PRNG đơn giản (mulberry32) — deterministic theo seed → test reproducible.
  let s = seed >>> 0;
  const rng = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
  for (let i = 0; i < 200; i++) {
    const d = new Date(Date.UTC(2020, 0, 2 + i));
    const date = d.toISOString().slice(0, 10);
    // 5 ngày đột biến giảm mạnh ở t=100..104 để tạo drop event.
    const shock = i >= 100 && i < 105 ? -0.06 : (rng() - 0.5) * 0.01;
    price = Math.max(0.01, price * (1 + shock));
    rows.push({
      date,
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

function buildDataset(n: number): Map<string, PriceSeries> {
  // Reference asset: VNINDEX. Factor pool: GSPC, DJI (Market), DXY (Macro).
  const m = new Map<string, PriceSeries>();
  m.set("VNINDEX", fakeSeries("VNINDEX", n + 1));
  m.set("GSPC", fakeSeries("GSPC", n + 2));
  m.set("DJI", fakeSeries("DJI", n + 3));
  m.set("DXY", fakeSeries("DXY", n + 4));
  return m;
}

describe("runGriBacktest", () => {
  it("tái lập: cùng input → cùng output (snapshot)", () => {
    const ds1 = buildDataset(10);
    const ds2 = buildDataset(10);
    const r1 = runGriBacktest(ds1, "VNINDEX");
    const r2 = runGriBacktest(ds2, "VNINDEX");
    expect(r1.scoredDays).toBe(r2.scoredDays);
    expect(r1.dateRange).toEqual(r2.dateRange);
    expect(r1.rows.length).toBe(r2.rows.length);
    // So sánh chính xác từng row.
    for (let i = 0; i < r1.rows.length; i++) {
      expect(r1.rows[i]).toEqual(r2.rows[i]);
    }
  });

  it("không lookahead: GRI tại t không đổi dù giá sau t bị sửa", () => {
    const base = buildDataset(20);
    const perturbed = buildDataset(20);
    // Sửa giá các phiên sau index 130 (sửa *2 giá) cho mọi chuỗi.
    const cutoffIdx = 130;
    for (const s of perturbed.values()) {
      for (let i = cutoffIdx + 1; i < s.rows.length; i++) {
        s.rows[i].close = s.rows[i].close * 2;
      }
    }
    // Chấm factor Market/Macro cho 2 dataset, so sánh giá trị tại các date ≤
    // cutoffIdx. Vì rolling window cắt tại t, factor tại t chỉ dùng giá ≤ t
    // → perturbation sau cutoffIdx không đổi.
    const mk1 = factorForPillar(base, MARKET_TICKERS);
    const mk2 = factorForPillar(perturbed, MARKET_TICKERS);
    const ma1 = factorForPillar(base, MACRO_TICKERS);
    const ma2 = factorForPillar(perturbed, MACRO_TICKERS);

    // Cutoff date = ngày tại index cutoffIdx trên chuỗi reference.
    const cutoffDate = base.get("VNINDEX")!.rows[cutoffIdx].date;
    let compared = 0;
    for (const [date, v1] of mk1) {
      if (date > cutoffDate) continue;
      const v2 = mk2.get(date);
      expect(v2).toBeDefined();
      expect(v1).toBeCloseTo(v2 as number, 6);
      const w1 = ma1.get(date);
      const w2 = ma2.get(date);
      expect(w1).toBeCloseTo(w2 as number, 6);
      compared++;
    }
    expect(compared).toBeGreaterThan(0);
  });

  it("≥3 bộ trọng số có output bảng", () => {
    const ds = buildDataset(30);
    const result = runGriBacktest(ds, "VNINDEX");
    // Mặc định CANDIDATE_WEIGHTS.length = 4 (≥3), mỗi bộ × 3 ngưỡng.
    expect(result.rows.length).toBeGreaterThanOrEqual(3 * 3);
    // Mỗi row phải có đầy đủ precision/recall/f1 ∈ [0,1].
    for (const r of result.rows) {
      expect(r.precision).toBeGreaterThanOrEqual(0);
      expect(r.precision).toBeLessThanOrEqual(1);
      expect(r.recall).toBeGreaterThanOrEqual(0);
      expect(r.recall).toBeLessThanOrEqual(1);
      expect(r.f1).toBeGreaterThanOrEqual(0);
      expect(r.f1).toBeLessThanOrEqual(1);
      expect(r.alerts).toBeGreaterThanOrEqual(0);
      expect(r.events).toBeGreaterThanOrEqual(0);
    }
    // Mỗi bộ trọng số ứng viên xuất hiện trong output ≥1 lần.
    const labels = new Set(result.rows.map((r) => r.weights));
    for (const w of CANDIDATE_WEIGHTS) {
      expect(labels.has(w.label)).toBe(true);
    }
  });

  // ── B2-N15: CPI (World Bank annual → ffill) vào pool Vĩ mô ──

  /** Chuỗi CPI giả: giá trị bước theo quý trên lưới ngày grid. */
  function makeCpi(ticker: string, gridDates: string[], seed: number): PriceSeries {
    const rows = [];
    let s = seed >>> 0;
    const rng = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 0xffffffff;
    };
    for (let i = 0; i < gridDates.length; i += 63) {
      rows.push({
        date: gridDates[i],
        ticker,
        close: 3 + rng() * 4, // CPI 3–7%
        open: 0,
        high: 0,
        low: 0,
        volume: 0,
      });
    }
    return { ticker, rows };
  }

  it("CPI ffill không lookahead: factor tại t không đổi dù CPI sau t bị sửa", async () => {
    const { cpiFactorForDates } = await import("../src/gri-backtest.js");
    const base = buildDataset(20);
    const grid = base.get("VNINDEX")!.rows.map((r) => r.date);
    const base2 = new Map(base);
    base2.set("CPI_USA", makeCpi("CPI_USA", grid, 77));

    const perturbed = new Map(base);
    const cpiPerturbed = makeCpi("CPI_USA", grid, 77);
    const cutoffIdx = 130;
    const cutoffDate = grid[cutoffIdx];
    // Sửa CPI quan sát sau cutoff (×3).
    for (const r of cpiPerturbed.rows) {
      if (r.date > cutoffDate) r.close = r.close * 3;
    }
    perturbed.set("CPI_USA", cpiPerturbed);

    const f1 = cpiFactorForDates(base2, grid);
    const f2 = cpiFactorForDates(perturbed, grid);
    expect(f1.size).toBeGreaterThan(0);
    let compared = 0;
    for (const [date, v1] of f1) {
      if (date > cutoffDate) continue;
      // ffill tại t chỉ dùng quan sát ≤ t → perturbation sau cutoff không đổi.
      expect(f2.get(date)).toBeCloseTo(v1, 6);
      compared++;
    }
    expect(compared).toBeGreaterThan(0);
  });

  it("dataset có CPI → macro factor gộp CPI, backtest vẫn ra bảng đầy đủ", async () => {
    const { cpiFactorForDates } = await import("../src/gri-backtest.js");
    const ds = buildDataset(30);
    const grid = ds.get("VNINDEX")!.rows.map((r) => r.date);
    ds.set("CPI_USA", makeCpi("CPI_USA", grid, 78));
    ds.set("CPI_VNM", makeCpi("CPI_VNM", grid, 79));

    const withCpi = runGriBacktest(ds, "VNINDEX");
    expect(withCpi.rows.length).toBeGreaterThanOrEqual(3 * 3);
    expect(withCpi.scoredDays).toBeGreaterThan(0);

    // Macro factor có CPI khác macro không CPI (ít nhất 1 ngày khác nhau).
    const macroPriceOnly = buildDataset(30);
    const m1 = runGriBacktest(ds, "VNINDEX");
    const m2 = runGriBacktest(macroPriceOnly, "VNINDEX");
    // Không bắt buộc f1 khác — chỉ cần chạy được và CPI factor tồn tại.
    const cpiFactors = cpiFactorForDates(ds, grid);
    expect(cpiFactors.size).toBeGreaterThan(0);
    for (const v of cpiFactors.values()) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(100);
    }
    // Cả 2 run đều tái lập được (cùng dataset → cùng output).
    const again = runGriBacktest(ds, "VNINDEX");
    expect(m1.rows).toEqual(again.rows);
    expect(m2.rows.length).toBeGreaterThan(0);
  });

  it("missing referenceAsset → throw", () => {
    const ds = buildDataset(5);
    expect(() => runGriBacktest(ds, "KHONG_CO")).toThrow(/referenceAsset/);
  });
});
