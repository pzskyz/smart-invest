import { describe, expect, it } from "vitest";
import type { Transaction } from "../api";
import { calcItemSummary, computeXIRR } from "./itemSummary";

const YEAR = 365.24 * 24 * 3600 * 1000;
const tx = (type: string, qty: string, price: string, date = "2025-01-10T00:00:00Z"): Transaction =>
  ({ id: Math.random(), itemId: 1, type, qty, price, fee: "0", date, note: null }) as unknown as Transaction;

describe("computeXIRR", () => {
  it("−1000 hôm nay, +1100 sau đúng 1 năm → 10%", () => {
    const t0 = new Date("2025-01-01T00:00:00Z");
    const r = computeXIRR([
      { date: t0, amount: -1000 },
      { date: new Date(t0.getTime() + YEAR), amount: 1100 },
    ]);
    expect(r).not.toBeNull();
    expect(r!).toBeCloseTo(10, 4);
  });

  it("ít hơn 2 dòng tiền → null", () => {
    expect(computeXIRR([{ date: new Date(), amount: -1 }])).toBeNull();
  });
});

describe("calcItemSummary — giá vốn bình quân", () => {
  it("mua 100 @10, bán 50 → còn 50, giá vốn TB vẫn 10, vốn còn lại 500", () => {
    const s = calcItemSummary([tx("buy", "100", "10"), tx("sell", "50", "15", "2025-02-01T00:00:00Z")], "12");
    expect(s.qtyHeld).toBe(50);
    expect(s.avgCost).toBe(10);
    expect(s.totalCost).toBe(500);
    expect(s.currentValue).toBe(600);
    expect(s.totalPnl).toBe(100);
    expect(s.pnlPct).toBeCloseTo(20, 6);
  });

  it("mua 2 lần giá khác nhau → bình quân gia quyền; bán hết → vốn 0", () => {
    const s = calcItemSummary([tx("buy", "10", "100"), tx("buy", "30", "200"), tx("sell", "40", "300", "2025-03-01T00:00:00Z")], null);
    expect(s.qtyHeld).toBe(0);
    expect(s.totalCost).toBe(0);
    expect(s.avgCost).toBe(0);
    const half = calcItemSummary([tx("buy", "10", "100"), tx("buy", "30", "200")], null);
    expect(half.avgCost).toBe(175);
  });

  it("chưa có giá hiện tại → giá trị / lãi lỗ null", () => {
    const s = calcItemSummary([tx("buy", "1", "1000")], null);
    expect(s.currentPrice).toBeNull();
    expect(s.totalPnl).toBeNull();
  });
});
