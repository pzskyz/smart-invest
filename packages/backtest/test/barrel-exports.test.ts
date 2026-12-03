// B3-N43b — regression P0 19/11: barrel thiếu export YAHOO_REFRESH_TARGETS /
// refreshProgressWarning → scripts/fetch-yahoo-extra.ts import undefined →
// "TARGETS is not iterable" khi cron chạy thật. Test CHẠY barrel (không đọc text)
// để miss kiểu này không lặp lại.
import { describe, expect, it } from "vitest";
import * as barrel from "../src/index.js";

describe("barrel exports dùng bởi scripts (B3-N43b)", () => {
  it("YAHOO_REFRESH_TARGETS là array không rỗng", () => {
    expect(Array.isArray(barrel.YAHOO_REFRESH_TARGETS)).toBe(true);
    expect(barrel.YAHOO_REFRESH_TARGETS.length).toBeGreaterThan(0);
  });

  it("K1a: channel-fit export qua barrel (measureChannels/fitChannels/CHANNELS...)", () => {
    expect(typeof barrel.measureChannels).toBe("function");
    expect(typeof barrel.fitChannels).toBe("function");
    expect(typeof barrel.fitProfileFromJ1).toBe("function");
    expect(Array.isArray(barrel.CHANNELS)).toBe(true);
    expect(barrel.CHANNELS).toHaveLength(6);
    expect(barrel.DRAWDOWN_LIMITS.can_bang).toBe(0.2);
    expect(Array.isArray(barrel.K1_PRICE_FILES)).toBe(true);
  });

  it("K3: stock-screen export qua barrel (API + script dùng)", () => {
    expect(typeof barrel.screenStocks).toBe("function");
    expect(typeof barrel.parseUniverseCsv).toBe("function");
    expect(typeof barrel.parseStocksCsv).toBe("function");
    expect(typeof barrel.parseIndexCsv).toBe("function");
    expect(barrel.BETA_LIMITS.chu_dong).toBe(1.5);
  });

  it("refreshProgressWarning là hàm", () => {
    expect(typeof barrel.refreshProgressWarning).toBe("function");
  });
});
