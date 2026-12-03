// Test B3-N43 — Bộ L: L1 hằng ticker chung + WARN không tiến (P2 động).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  YAHOO_REFRESH_TARGETS,
  YAHOO_ENGINE_TICKERS,
  MARKET_TICKERS,
  MACRO_TICKERS,
  lastCsvDate,
  refreshProgressWarning,
} from "../src/gri-backtest.js";

describe("B3-N43 L1 — refresh đủ series (hằng số chung)", () => {
  it("AC1: 13 target Yahoo (12 + BTC-USD K1a); mọi ticker giá engine dùng (trừ VN nguồn) đều có target; script không còn hardcode P2", () => {
    // đủ 13 target (11 giá + USDVND + BTC cho J2/K1)
    expect(YAHOO_REFRESH_TARGETS).toHaveLength(13);
    // mọi target.ticker đều là ticker engine nhận (trừ USDVND tỷ giá riêng)
    const engineSet = new Set([...MARKET_TICKERS, ...MACRO_TICKERS, "USDVND", "VIX", "BTC"]); // VIX pool Market (comment B2-N15 — không nằm trong MARKET_TICKERS)
    for (const t of YAHOO_REFRESH_TARGETS) {
      expect(engineSet.has(t.ticker)).toBe(true);
    }
    // MỌI ticker giá engine Yahoo-capable đều được phủ (KHÔNG series đứng kiểu E3)
    const targetSet = new Set(YAHOO_REFRESH_TARGETS.map((t) => t.ticker));
    for (const t of YAHOO_ENGINE_TICKERS) {
      expect(targetSet.has(t)).toBe(true);
    }
    // K1a: BTC-USD → btc_usd.csv (KHÔNG đụng crypto_btc.csv của CoinGecko)
    const btc = YAHOO_REFRESH_TARGETS.find((t) => t.ticker === "BTC")!;
    expect(btc).toEqual({ quote: "BTC-USD", file: "btc_usd.csv", ticker: "BTC" });
    expect(YAHOO_REFRESH_TARGETS.some((t) => t.file === "crypto_btc.csv")).toBe(false);
    // không file đích nào bị 2 target ghi
    expect(new Set(YAHOO_REFRESH_TARGETS.map((t) => t.file)).size).toBe(YAHOO_REFRESH_TARGETS.length);
    // 2 NƠI CÙNG NGUỒN: script import từ engine — file script không còn
    // TARGETS riêng lẻ hardcode (đọc text khẳng định)
    const script = readFileSync(
      join(process.cwd(), "..", "..", "scripts", "fetch-yahoo-extra.ts"),
      "utf-8",
    );
    expect(script).toContain("YAHOO_REFRESH_TARGETS");
    expect(script).toContain("Date.now()");
    expect(script).not.toContain("2026-11-01");
    expect(script).not.toContain('const TARGETS: Array<[string, string, string]> = [');
  });

  it("AC2: WARN khi ngày cuối KHÔNG tiến; tiến bình thường → null; file mới (chưa có cũ) → null", () => {
    const oldCsv = "date,ticker,close\n2026-10-28,X,1\n2026-10-30,X,2\n";
    // new giống old → không tiến → WARN
    const warnSame = refreshProgressWarning("sp500.csv", oldCsv, oldCsv);
    expect(warnSame).toContain("WARN");
    expect(warnSame).toContain("KHÔNG tiến");
    expect(warnSame).toContain("2026-10-30");
    // new LÙI (Yahoo trả ít hơn) → WARN
    const newer = "date,ticker,close\n2026-10-28,X,1\n2026-11-03,X,3\n";
    expect(refreshProgressWarning("sp500.csv", oldCsv, newer)).toBeNull();
    // lần đầu (chưa có file cũ) → không WARN
    expect(refreshProgressWarning("sp500.csv", null, newer)).toBeNull();
    // lastCsvDate helper: max date cột date, bỏ header/dòng rác
    expect(lastCsvDate(oldCsv)).toBe("2026-10-30");
    expect(lastCsvDate("date,ticker\n")).toBeNull();
  });
});
