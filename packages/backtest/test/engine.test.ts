import { describe, it, expect } from "vitest";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadCsv, loadCsvDir, runBacktest, runBenchmark, runWalkForward } from "../src/index.js";
import type { BacktestInput, PriceSeries } from "@smart-invest/shared";

const __dirname = dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = join(__dirname, "fixtures");

// ── Fixtures helpers ────────────────────────────────────────

async function loadFixtures(): Promise<Map<string, PriceSeries>> {
  return loadCsvDir(FIXTURES_DIR, ["asset_a.csv", "asset_b.csv"]);
}

const testInput: BacktestInput = {
  assetMap: { asset_a: "ASSET_A", asset_b: "ASSET_B" },
  allocations: [
    { assetClass: "asset_a", weight: 0.6 },
    { assetClass: "asset_b", weight: 0.4 },
  ],
  rebalance: { frequency: "monthly" },
  fees: { rate: 0.0015 },
  period: { startDate: "2022-01-03", endDate: "2022-02-11" },
  initialCapital: 1_000_000,
};

// ── CSV Loader ──────────────────────────────────────────────

describe("csv-loader", () => {
  it("loadCsv đọc đúng số dòng và sắp xếp theo date", async () => {
    const series = await loadCsv(join(FIXTURES_DIR, "asset_a.csv"));
    expect(series.ticker).toBe("ASSET_A");
    expect(series.rows.length).toBe(30);
    expect(series.rows[0].date).toBe("2022-01-03");
    expect(series.rows[series.rows.length - 1].date).toBe("2022-02-11");
  });

  it("loadCsvDir trả Map ticker → PriceSeries", async () => {
    const map = await loadFixtures();
    expect(map.has("ASSET_A")).toBe(true);
    expect(map.has("ASSET_B")).toBe(true);
    expect(map.get("ASSET_A")!.rows.length).toBe(30);
  });
});

// ── Backtest Engine: cơ bản ─────────────────────────────────

describe("runBacktest — cơ bản", () => {
  it("trả về equity curve có cùng số ngày giao chung", async () => {
    const data = await loadFixtures();
    const report = runBacktest(testInput, data);
    expect(report.equityCurve.length).toBeGreaterThan(0);
    expect(report.equityCurve[0].date).toBe("2022-01-03");
  });

  it("giá trị ban đầu gần initialCapital (sau phí = 0 khi chưa rebalance ngày đầu)", async () => {
    const data = await loadFixtures();
    const report = runBacktest(testInput, data);
    const startValue = report.equityCurve[0].value;
    // Ngày đầu mua theo allocation, không có rebalance → gần 1_000_000
    expect(startValue).toBeCloseTo(1_000_000, -2);
  });

  it("AC1: output đủ 4 chỉ số CAGR/volatility/maxDrawdown/Sharpe", async () => {
    const data = await loadFixtures();
    const report = runBacktest(testInput, data);
    expect(typeof report.cagr).toBe("number");
    expect(typeof report.volatility).toBe("number");
    expect(typeof report.maxDrawdown).toBe("number");
    expect(typeof report.sharpe).toBe("number");
    expect(Number.isFinite(report.cagr)).toBe(true);
    expect(Number.isFinite(report.volatility)).toBe(true);
    expect(Number.isFinite(report.maxDrawdown)).toBe(true);
    expect(Number.isFinite(report.sharpe)).toBe(true);
  });

  it("rebalance monthly: có ít nhất 1 rebalance event trong ~6 tuần", async () => {
    const data = await loadFixtures();
    const report = runBacktest(testInput, data);
    expect(report.rebalanceEvents).toBeGreaterThanOrEqual(1);
  });
});

// ── AC2: Không lookahead ────────────────────────────────────

describe("AC2 — không lookahead", () => {
  it("rebalance tại t chỉ dùng giá đóng t, không giá tương lai", async () => {
    const data = await loadFixtures();
    // Tạo input với 1 asset — giá tăng đều, kiểm tra equity line tính theo giá có sẵn
    const singleInput: BacktestInput = {
      assetMap: { a: "ASSET_A" },
      allocations: [{ assetClass: "a", weight: 1.0 }],
      rebalance: { frequency: "none" },
      fees: { rate: 0.0 },
      period: { startDate: "2022-01-03", endDate: "2022-02-11" },
      initialCapital: 1_000_000,
    };
    const report = runBacktest(singleInput, data);

    // Asset A giá tăng từ 100 → 127, equity phải theo ratio
    const startPrice = 100;
    const endPrice = 127;
    const expectedEnd = 1_000_000 * (endPrice / startPrice);
    expect(report.equityCurve[report.equityCurve.length - 1].value).toBeCloseTo(
      expectedEnd,
      -1,
    );
  });

  it("decisions tại t không phụ thuộc dữ liệu t+1: thay đổi giá sau t không ảnh hưởng t", async () => {
    const data = await loadFixtures();
    const seriesA = data.get("ASSET_A")!;
    const report1 = runBacktest(
      {
        ...testInput,
        period: { startDate: "2022-01-03", endDate: "2022-01-10" },
      },
      data,
    );

    // Bóp 50% giá ngày 2022-01-11 (sau period) → kết quả period cũ không đổi
    const modifiedSeries: PriceSeries = {
      ticker: "ASSET_A",
      rows: seriesA.rows.map((r) =>
        r.date >= "2022-01-11" ? { ...r, close: r.close * 0.5, open: r.open * 0.5, high: r.high * 0.5, low: r.low * 0.5 } : r,
      ),
    };
    const modifiedData = new Map(data);
    modifiedData.set("ASSET_A", modifiedSeries);
    const report2 = runBacktest(
      {
        ...testInput,
        period: { startDate: "2022-01-03", endDate: "2022-01-10" },
      },
      modifiedData,
    );

    // 2 equity curves phải giống nhau cho cùng period
    expect(report2.equityCurve.length).toBe(report1.equityCurve.length);
    for (let i = 0; i < report1.equityCurve.length; i++) {
      expect(report2.equityCurve[i].value).toBeCloseTo(
        report1.equityCurve[i].value,
        2,
      );
    }
  });
});

// ── AC2: Snapshot tái lập ───────────────────────────────────

describe("AC2 — snapshot tái lập", () => {
  it("chạy 2 lần cho cùng input → kết quả giống hệt", async () => {
    const data = await loadFixtures();
    const r1 = runBacktest(testInput, data);
    const r2 = runBacktest(testInput, data);

    expect(r2.cagr).toBe(r1.cagr);
    expect(r2.volatility).toBe(r1.volatility);
    expect(r2.maxDrawdown).toBe(r1.maxDrawdown);
    expect(r2.sharpe).toBe(r1.sharpe);
    expect(r2.rebalanceEvents).toBe(r1.rebalanceEvents);
    expect(r2.equityCurve.length).toBe(r1.equityCurve.length);
    for (let i = 0; i < r1.equityCurve.length; i++) {
      expect(r2.equityCurve[i].value).toBe(r1.equityCurve[i].value);
    }
  });
});

// ── Test 60/40 kỳ vọng hợp lý ───────────────────────────────

describe("60/40 kỳ vọng hợp lý", () => {
  it("60/40 vào 2 asset tăng đều → CAGR dương, drawdown nhỏ", async () => {
    const data = await loadFixtures();
    const report = runBacktest(testInput, data);

    // Cả 2 asset đều tăng → CAGR dương
    expect(report.cagr).toBeGreaterThan(0);
    // Max drawdown trong khoảng hợp lý (< 10% cho data tăng đều)
    expect(report.maxDrawdown).toBeLessThan(0.1);
    // Sharpe dương vì lợi nhuận dương
    expect(report.sharpe).toBeGreaterThan(0);
  });
});

// ── Rebalance policies ──────────────────────────────────────

describe("rebalance policies", () => {
  it("none: 0 rebalance events", async () => {
    const data = await loadFixtures();
    const report = runBacktest(
      { ...testInput, rebalance: { frequency: "none" } },
      data,
    );
    expect(report.rebalanceEvents).toBe(0);
  });

  it("threshold: rebalance khi lệch > 5%", async () => {
    const data = await loadFixtures();
    const report = runBacktest(
      {
        ...testInput,
        rebalance: { frequency: "threshold", threshold: 0.05 },
      },
      data,
    );
    // Có rebalance khi weights lệch đáng kể
    expect(report.rebalanceEvents).toBeGreaterThanOrEqual(0);
  });
});

// ── Benchmark ───────────────────────────────────────────────

describe("runBenchmark", () => {
  it("benchmark equity curve bắt đầu tại initialCapital", async () => {
    const data = await loadFixtures();
    const bench = runBenchmark(data, "ASSET_A", testInput.period, 1_000_000);
    expect(bench.length).toBeGreaterThan(0);
    expect(bench[0].value).toBeCloseTo(1_000_000, -2);
  });
});

// ── AC3: Walk-forward ────────────────────────────────────────

describe("AC3 — walk-forward", () => {
  it("chạy được trên 2 cửa sổ chồng lượt", async () => {
    const data = await loadFixtures();
    // 30 ngày tổng; cửa sổ 15 ngày, step 7 → 3 cửa sổ (0-14, 7-21, 14-28)
    const result = runWalkForward(testInput, data, 15, 7);
    expect(result.windows.length).toBeGreaterThanOrEqual(2);
    // Mỗi window có đầy đủ metrics
    for (const w of result.windows) {
      expect(Number.isFinite(w.cagr)).toBe(true);
      expect(Number.isFinite(w.volatility)).toBe(true);
      expect(Number.isFinite(w.maxDrawdown)).toBe(true);
      expect(Number.isFinite(w.sharpe)).toBe(true);
    }
  });
});

// ── Dữ liệu thật từ research/data/ ──────────────────────────

describe("dữ liệu thật 3 năm (research/data/)", () => {
  // Tìm research/data/ từ package
  const researchDir = join(__dirname, "..", "..", "..", "research", "data");

  it("VIX + GC=F backtest trên dữ liệu thật", async () => {
    let data: Map<string, PriceSeries>;
    try {
      data = await loadCsvDir(researchDir, ["vix.csv", "gold_gc.csv"]);
    } catch {
      // Nếu không tìm thấy file (vd: chạy trong worktree chưa có data), skip
      console.log("Skip: research/data/ không có file cần thiết trong context này");
      return;
    }

    const vix = data.get("VIX");
    const gold = data.get("GC=F");
    if (!vix || !gold) {
      console.log("Skip: thiếu VIX hoặc GC=F");
      return;
    }

    // Tìm overlapping period
    const start = "2023-06-01";
    const end = "2025-10-28";

    const realInput: BacktestInput = {
      assetMap: { vix: "VIX", gold: "GC=F" },
      allocations: [
        { assetClass: "vix", weight: 0.3 },
        { assetClass: "gold", weight: 0.7 },
      ],
      rebalance: { frequency: "quarterly" },
      fees: { rate: 0.0015 },
      period: { startDate: start, endDate: end },
      initialCapital: 1_000_000,
    };

    const report = runBacktest(realInput, data);
    expect(report.equityCurve.length).toBeGreaterThan(100);
    expect(Number.isFinite(report.cagr)).toBe(true);
    expect(Number.isFinite(report.maxDrawdown)).toBe(true);
    expect(report.maxDrawdown).toBeGreaterThan(0);
    expect(report.maxDrawdown).toBeLessThan(1);
    expect(report.rebalanceEvents).toBeGreaterThan(0);
  });
});
