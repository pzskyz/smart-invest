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

  it("refreshProgressWarning là hàm", () => {
    expect(typeof barrel.refreshProgressWarning).toBe("function");
  });
});
