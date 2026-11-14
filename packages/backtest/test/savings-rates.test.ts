// Test savings-rates (B3-N37 — H2): bảng MANUAL upkeep ≥6 NH × 3 kỳ hạn.
import { describe, expect, it } from "vitest";
import {
  SAVINGS_RATES,
  SAVINGS_RATES_DISCLAIMER,
  SAVINGS_RATES_SOURCE,
  SAVINGS_RATES_UPDATED_AT,
  bestSavingsRate,
  savingsRateTable,
} from "../src/savings-rates.js";

describe("SAVINGS_RATES (B3-N37)", () => {
  it("AC1: ≥6 ngân hàng, mỗi NH đủ 3 kỳ hạn, rate hợp lý 0–20%/năm", () => {
    expect(SAVINGS_RATES.length).toBeGreaterThanOrEqual(6);
    for (const r of SAVINGS_RATES) {
      expect(r.bank.length).toBeGreaterThan(0);
      for (const rate of [r.term3m, r.term6m, r.term12m]) {
        expect(rate).toBeGreaterThan(0);
        expect(rate).toBeLessThan(20);
      }
    }
  });

  it("bestSavingsRate = max đúng toàn bảng (bank × kỳ hạn)", () => {
    const best = bestSavingsRate();
    let max = -1;
    for (const r of SAVINGS_RATES) {
      for (const v of [r.term3m, r.term6m, r.term12m]) if (v > max) max = v;
    }
    expect(best.rate).toBe(max);
    // bank trả về phải có rate == best (không bị lệch dòng)
    const row = SAVINGS_RATES.find((r) => r.bank === best.bank)!;
    expect([row.term3m, row.term6m, row.term12m]).toContain(best.rate);
  });

  it("minh bạch: updatedAt format + nguồn + disclaimer lộ thời gian", () => {
    expect(SAVINGS_RATES_UPDATED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(SAVINGS_RATES_SOURCE.toLowerCase()).toContain("công khai");
    expect(SAVINGS_RATES_SOURCE).toContain("không scrape");
    expect(SAVINGS_RATES_DISCLAIMER).toContain("lỗi thời");
    const table = savingsRateTable();
    expect(table.updatedAt).toBe(SAVINGS_RATES_UPDATED_AT);
    expect(table.rates).toHaveLength(SAVINGS_RATES.length);
    expect(table.disclaimer).toBe(SAVINGS_RATES_DISCLAIMER);
  });
});
