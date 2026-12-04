import { describe, expect, it } from "vitest";
import { valueItem, type ValuationTx } from "./item-valuation.js";

const tx = (type: string, qty: number, price: number, date = "2025-01-10T00:00:00Z"): ValuationTx => ({ type, qty: String(qty), price: String(price), date });
const SNAP = { snapshotPrice: "15000", snapshotAt: "2026-12-01T00:00:00Z" };

describe("valueItem — số lượng × đơn giá (một nguồn số)", () => {
  it("chưa có giá: theo vốn đã bỏ vào, chưa có lãi/lỗ", () => {
    const v = valueItem({ txs: [tx("buy", 100, 10_000)] });
    expect(v).toMatchObject({ basis: "net_invested", qtyHeld: 100, netInvested: 1_000_000, costBasis: 1_000_000, avgCost: 10_000, price: null, value: 1_000_000, asOf: null, pnl: null, pnlPct: null });
  });

  it("có giá snapshot: giá trị = SL × giá, lãi/lỗ so với giá vốn", () => {
    const v = valueItem({ txs: [tx("buy", 100, 10_000)], ...SNAP });
    expect(v).toMatchObject({ basis: "price_snapshot", qtyHeld: 100, price: 15_000, value: 1_500_000, pnl: 500_000 });
    expect(v.pnlPct).toBeCloseTo(50, 6);
    expect(v.asOf?.toISOString()).toBe("2026-12-01T00:00:00.000Z");
  });

  it("bán bớt: giá vốn bình quân giữ nguyên, vốn đã bỏ vào giảm theo tiền bán", () => {
    const v = valueItem({ txs: [tx("buy", 100, 10_000), tx("sell", 20, 12_000, "2025-03-10T00:00:00Z")], ...SNAP });
    expect(v).toMatchObject({ qtyHeld: 80, netInvested: 760_000, costBasis: 800_000, avgCost: 10_000, value: 1_200_000, pnl: 400_000 });
  });

  it("bán hết: giá vốn phần đang giữ = 0, không còn giá trị theo snapshot", () => {
    const v = valueItem({ txs: [tx("buy", 10, 100), tx("buy", 30, 200), tx("sell", 40, 300, "2025-03-01T00:00:00Z")], ...SNAP });
    expect(v).toMatchObject({ qtyHeld: 0, costBasis: 0, avgCost: 0, basis: "net_invested", value: -5_000, pnl: null });
  });

  it("định giá lại: giá trị = lần định giá gần nhất + dòng mua/bán sau đó", () => {
    const v = valueItem({
      txs: [tx("buy", 1, 2_000_000_000), tx("revaluation", 1, 2_500_000_000, "2025-06-01T00:00:00Z"), tx("buy", 1, 100_000_000, "2025-07-01T00:00:00Z")],
    });
    expect(v).toMatchObject({ basis: "revaluation", qtyHeld: 2, value: 2_600_000_000, netInvested: 2_100_000_000, costBasis: 2_100_000_000, pnl: 500_000_000 });
    expect(v.price).toBe(1_300_000_000); // suy ra từ giá trị / số lượng
    expect(v.asOf?.toISOString()).toBe("2025-06-01T00:00:00.000Z");
  });

  it("định giá lại TRƯỚC lần mua cuối vẫn lấy đúng mốc gần nhất", () => {
    const v = valueItem({
      txs: [tx("buy", 1, 100), tx("revaluation", 1, 120, "2025-02-01T00:00:00Z"), tx("revaluation", 1, 90, "2025-03-01T00:00:00Z")],
    });
    expect(v).toMatchObject({ basis: "revaluation", value: 90, pnl: -10 });
    expect(v.asOf?.toISOString()).toBe("2025-03-01T00:00:00.000Z");
  });

  it("vốn góp (escrow) tính vào giá vốn nhưng không tính số lượng", () => {
    const v = valueItem({ txs: [tx("escrow", 1, 500_000_000)] });
    expect(v).toMatchObject({ qtyHeld: 0, escrow: 500_000_000, costBasis: 500_000_000, netInvested: 0, basis: "net_invested", value: 0, pnl: null });
  });

  it("có mã nhưng chưa có snapshot → theo vốn; snapshot không hợp lệ → theo vốn", () => {
    expect(valueItem({ txs: [tx("buy", 10, 1_000)] }).basis).toBe("net_invested");
    expect(valueItem({ txs: [tx("buy", 10, 1_000)], snapshotPrice: "0", snapshotAt: "2026-12-01T00:00:00Z" }).basis).toBe("net_invested");
    // Có giá snapshot nhưng không kèm thời điểm (web chỉ có latestPrice) → vẫn theo snapshot, asOf = null.
    expect(valueItem({ txs: [tx("buy", 10, 1_000)], snapshotPrice: "15000", snapshotAt: null })).toMatchObject({ basis: "price_snapshot", value: 150_000, asOf: null });
  });

  it("giao dịch đưa vào lộn xộn vẫn ra cùng kết quả (tự sắp theo ngày)", () => {
    const ordered = [tx("buy", 100, 10_000), tx("sell", 20, 12_000, "2025-03-10T00:00:00Z"), tx("buy", 10, 11_000, "2025-02-01T00:00:00Z")];
    const a = valueItem({ txs: ordered, ...SNAP });
    const b = valueItem({ txs: [...ordered].reverse(), ...SNAP });
    expect(b).toEqual(a);
    // Bán 20 sau khi đã mua 110 (giá vốn TB = 1.110.000/110) → vốn còn lại = 1.110.000 − 20×10.090,9…
    expect(a).toMatchObject({ qtyHeld: 90, netInvested: 870_000, value: 1_350_000 });
    expect(a.costBasis).toBeCloseTo(908_181.8181818182, 6);
  });

  it("số rỗng / không hợp lệ coi như 0 (không NaN)", () => {
    const v = valueItem({ txs: [{ type: "buy", qty: null, price: "abc", date: "2025-01-10T00:00:00Z" }, tx("buy", 2, 5)] });
    expect(v).toMatchObject({ qtyHeld: 2, netInvested: 10, value: 10 });
  });
});
