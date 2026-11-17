// Test B3-N44 — Bộ L L3 parity: buildGriFactors dùng chung + GRI_MODEL.
import { describe, expect, it } from "vitest";
import {
  buildGriFactors,
  factorForPillar,
  GRI_MODEL,
  officialGriWeights,
  CANDIDATE_WEIGHTS,
  type PriceSeries,
} from "../src/gri-backtest.js";
import type { PriceRow } from "@smart-invest/shared";

/** Chuỗi synthetic determinstic — n phiên từ startDate, random walk seed const */
function makeSeries(
  ticker: string,
  n: number,
  seed: number,
  startPrice = 100,
  dropAt?: { idx: number; pct: number },
): PriceSeries {
  const rows: PriceRow[] = [];
  let price = startPrice;
  let s = seed;
  const rand = () => {
    // LCG determinstic
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  const d0 = new Date(Date.UTC(2026, 0, 1));
  for (let i = 0; i < n; i++) {
    const d = new Date(d0);
    d.setUTCDate(d.getUTCDate() + i);
    // bỏ cuối tuần
    const wd = d.getUTCDay();
    if (wd === 0 || wd === 6) continue;
    let pct = (rand() - 0.5) * 0.02; // ±1%
    if (dropAt && i >= dropAt.idx && i < dropAt.idx + 5) pct = -dropAt.pct / 5;
    price = price * (1 + pct);
    const date = d.toISOString().slice(0, 10);
    rows.push({ date, ticker, close: price, open: price, high: price, low: price, volume: 0 });
  }
  return { ticker, rows };
}

function makeCpi(ticker: string, points: Array<[string, number]>): PriceSeries {
  return {
    ticker,
    rows: points.map(([date, v]) => ({ date, ticker, close: v, open: v, high: v, low: v, volume: 0 })),
  };
}

describe("buildGriFactors (B3-N44 L3 — hàm chung 2 đường)", () => {
  const base = new Map<string, PriceSeries>([
    ["VNINDEX", makeSeries("VNINDEX", 100, 7, 1200)],
    ["VN30", makeSeries("VN30", 100, 11, 1200)],
    ["GSPC", makeSeries("GSPC", 100, 13, 5000)],
    ["DJI", makeSeries("DJI", 100, 17, 40000)],
    ["IXIC", makeSeries("IXIC", 100, 19, 15000)],
    ["DXY", makeSeries("DXY", 100, 23, 104)],
    ["GC=F", makeSeries("GC=F", 100, 29, 2400)],
    ["WTI", makeSeries("WTI", 100, 31, 75)],
    ["BZ", makeSeries("BZ", 100, 37, 80)],
    ["HG", makeSeries("HG", 100, 41, 4)],
    ["TNX", makeSeries("TNX", 100, 43, 4.2)],
    ["IRX", makeSeries("IRX", 100, 47, 4.3)],
  ]);

  it("AC1: CPI có trong dataset → macro gộp CPI (khác factorForPillar thuần); không CPI → giữ nguyên (backward compatible)", () => {
    const withCpi = new Map(base);
    withCpi.set(
      "CPI_USA",
      makeCpi("CPI_USA", [
        ["2025-12-31", 2.8],
        ["2026-03-31", 3.1],
        ["2026-06-30", 3.4],
      ]),
    );
    const fCpi = buildGriFactors(withCpi, "VNINDEX");
    const fPlain = buildGriFactors(base, "VNINDEX");
    const plainMacro = factorForPillar(base, ["DXY", "GC=F", "WTI", "BZ", "HG", "TNX", "IRX"]);
    // không CPI → macro y hệt factorForPillar thuần
    expect(fPlain.macro.size).toBe(plainMacro.size);
    for (const [d, v] of plainMacro) {
      expect(fPlain.macro.get(d)).toBe(v);
    }
    // có CPI → macro khác (đã trung bình với CPI ffill)
    const plainMacroCpi = factorForPillar(withCpi, ["DXY", "GC=F", "WTI", "BZ", "HG", "TNX", "IRX"]);
    let different = 0;
    for (const [d, v] of fCpi.macro) {
      const pv = plainMacroCpi.get(d);
      if (pv !== undefined && Math.abs(v - pv) > 1e-9) different++;
    }
    expect(different).toBeGreaterThan(0);
  });

  it("AC2 nền: cùng dataset → buildGriFactors 2 lần gọi cho cùng factors (deterministic)", () => {
    const a = buildGriFactors(base, "VNINDEX");
    const b = buildGriFactors(base, "VNINDEX");
    expect(a.macro.size).toBe(b.macro.size);
    for (const [d, v] of a.macro) expect(b.macro.get(d)).toBe(v);
  });

  it("AC3: GRI_MODEL = cấu hình chính thức f1=.75 — officialGriWeights cùng nguồn, label khớp CANDIDATE_WEIGHTS", () => {
    expect(GRI_MODEL.f1).toBe(0.75);
    expect(GRI_MODEL.weightsLabel).toBe("3-trụ MVP 43,75/31,25/25/0/0");
    expect(GRI_MODEL.weights).toBe(CANDIDATE_WEIGHTS.find((w) => w.label === GRI_MODEL.weightsLabel));
    expect(officialGriWeights()).toBe(GRI_MODEL.weights);
    expect(GRI_MODEL.f1Source).toContain("plan v0.6");
  });
});
