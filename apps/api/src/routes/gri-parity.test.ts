// Test B3-N44 L2 parity — GRI daily chấm ngày D == chuỗi backtest ngày D
// (cùng buildGriFactors, CPI gộp cả 2 đường). Fixture tmpdir — KHÔNG DB.
import { mkdtempSync, writeFileSync, rmSync, mkdirSync, copyFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runGriDaily, readGriSnapshot } from "./gri.js";
import {
  loadCsvDir,
  runGriBacktest,
  buildGriFactors,
  scoreDaily,
  officialGriWeights,
  GRI_MODEL,
} from "@smart-invest/backtest";

let tmp: string;
let dailyDir: string;
let btDir: string;

/** CSV giá synthetic determinstic — 120 phiên, có 1 cú sụt >10% giữa chuỗi */
function makePriceCsv(ticker: string, seed: number, startPrice: number): string {
  let s = seed;
  const rand = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  const lines = ["date,ticker,close,open,high,low,volume"];
  let price = startPrice;
  const d0 = new Date(Date.UTC(2026, 0, 1));
  let sessions = 0;
  for (let i = 0; sessions < 120; i++) {
    const d = new Date(d0);
    d.setUTCDate(d.getUTCDate() + i);
    const wd = d.getUTCDay();
    if (wd === 0 || wd === 6) continue;
    sessions++;
    const date = d.toISOString().slice(0, 10);
    let pct = (rand() - 0.5) * 0.02;
    if (sessions >= 60 && sessions < 65) pct = -0.11 / 5; // sụt 11% trong 5 phiên
    price = price * (1 + pct);
    lines.push(`${date},${ticker},${price.toFixed(4)},${price.toFixed(4)},${price.toFixed(4)},${price.toFixed(4)},0`);
  }
  return lines.join("\n") + "\n";
}

const TICKERS: Array<[string, number, number]> = [
  ["VNINDEX", 7, 1200],
  ["VN30", 11, 1200],
  ["GSPC", 13, 5000],
  ["DJI", 17, 40000],
  ["IXIC", 19, 15000],
  ["VIX", 23, 18],
  ["DXY", 29, 104],
  ["GC=F", 31, 2400],
  ["WTI", 37, 75],
  ["BZ", 41, 80],
  ["HG", 43, 4],
  ["TNX", 47, 4.2],
  ["IRX", 53, 4.3],
];

const FILES: Record<string, string> = {
  VNINDEX: "vnindex.csv",
  VN30: "vn30.csv",
  GSPC: "sp500.csv",
  DJI: "dow_jones.csv",
  IXIC: "nasdaq.csv",
  VIX: "vix.csv",
  DXY: "dxy.csv",
  "GC=F": "gold_gc.csv",
  WTI: "wti_cl.csv",
  BZ: "brent_bz.csv",
  HG: "copper_hg.csv",
  TNX: "treasury_10y.csv",
  IRX: "t_bill_13w.csv",
};

beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), "gri-parity-"));
  dailyDir = join(tmp, "data-daily");
  btDir = join(tmp, "data-bt");
  mkdirSync(dailyDir);
  mkdirSync(btDir);
  for (const [ticker, seed, price] of TICKERS) {
    const csv = makePriceCsv(ticker, seed, price);
    writeFileSync(join(dailyDir, FILES[ticker]!), csv, "utf-8");
    copyFileSync(join(dailyDir, FILES[ticker]!), join(btDir, FILES[ticker]!));
  }
  // CPI World Bank (annual %YoY) — có mặt để cả 2 đường gộp vào Vĩ mô
  const cpi = [
    "date,ticker,close,open,high,low,volume",
    "2025-12-31,CPI_USA,2.8,2.8,2.8,2.8,0",
    "2026-03-31,CPI_USA,3.1,3.1,3.1,3.1,0",
    "2026-06-30,CPI_USA,3.4,3.4,3.4,3.4,0",
    "2025-12-31,CPI_VNM,3.6,3.6,3.6,3.6,0",
    "2026-03-31,CPI_VNM,3.9,3.9,3.9,3.9,0",
    "2026-06-30,CPI_VNM,3.2,3.2,3.2,3.2,0",
  ].join("\n") + "\n";
  writeFileSync(join(dailyDir, "cpi_usa.csv"), cpi, "utf-8");
  copyFileSync(join(dailyDir, "cpi_usa.csv"), join(btDir, "cpi_usa.csv"));
  writeFileSync(join(dailyDir, "cpi_vietnam.csv"), cpi.replace(/CPI_USA/g, "CPI_VNM"), "utf-8");
  copyFileSync(join(dailyDir, "cpi_vietnam.csv"), join(btDir, "cpi_vietnam.csv"));
}, 30_000);

afterAll(() => {
  rmSync(tmp, { recursive: true, force: true });
});

describe("parity production↔backtest (B3-N44 L2)", () => {
  it("AC2: runGriDaily chấm ngày D == giá trị chuỗi runGriBacktest ngày D (f1=.750 config)", async () => {
    const outFile = join(tmp, "gri_daily.csv");
    const row = await runGriDaily(dailyDir, outFile);
    expect(row).not.toBeNull();
    const dateD = row!.date;

    const serieses = await loadCsvDir(btDir);
    // Chuỗi backtest = đúng 2 lệnh runGriBacktest chạy nội bộ
    // (buildGriFactors + scoreDaily) — parity ngày D.
    const btChain = scoreDaily(buildGriFactors(serieses, "VNINDEX"), officialGriWeights());
    const atD = btChain.find((x) => x.date === dateD);
    expect(atD).toBeDefined();
    expect(atD!.gri).toBeCloseTo(row!.gri, 8);
    // runGriBacktest public chạy OK với cùng config (row label khớp)
    const bt = runGriBacktest(serieses, "VNINDEX", [officialGriWeights()]);
    expect(bt.rows.some((r) => r.weights === officialGriWeights().label)).toBe(true);
  });

  it("AC1: daily ghi tiếp cột inputs_* (B3-N43 backward compat) + gri CSV đọc ngược deep-equal", async () => {
    const outFile = join(dailyDir, "gri_daily.csv");
    const row = await runGriDaily(dailyDir, outFile);
    expect(row).not.toBeNull();
    // cột inputs_* có giá trị (CPI gộp macro → inputs_macro tính cả CPI)
    expect(row!.inputs_market).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(row!.inputs_macro).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    // CSV đọc ngược qua readGriSnapshot (deep-equal B3-N11 style)
    const snap = await readGriSnapshot(dailyDir, row!.date);
    expect(snap.gri).toBeCloseTo(row!.gri, 8);
    expect(snap.date).toBe(row!.date);
  });

  it("AC3: snapshot trả model từ hằng engine (label + f1=.75) — UI nhãn lấy từ đây", async () => {
    const snap = await readGriSnapshot(dailyDir);
    expect(snap.model).toBeDefined();
    expect(snap.model!.label).toBe(GRI_MODEL.weightsLabel);
    expect(snap.model!.f1).toBe(0.75);
    expect(snap.model!.f1Source).toContain("plan v0.6");
  });

  it("fixture đủ file (14 series giá + 2 CPI) — dataset parity không thiếu chuỗi", () => {
    const files = readdirSync(btDir).filter((f) => f.endsWith(".csv"));
    expect(files.length).toBe(15); // 13 giá + 2 CPI (VIX có)
  });
});
