// Test engine FIFO lãi/lỗ + báo cáo thuế (B3-N21 — H1 phần 1).
import { describe, expect, it } from "vitest";
import { computeTaxReport, type TaxTx } from "../src/index";

function tx(type: string, date: string, qty: string | null, price: string, fee = "0"): TaxTx {
  return { type, qty, price, fee, date };
}

describe("computeTaxReport — engine FIFO (B3-N21)", () => {
  it("AC1: FIFO đa lô — mua 2 lô giá khác nhau, bán 1 phần → cost basis lấy lô cũ nhất", () => {
    const txs = [
      tx("buy", "2024-01-10", "100", "50000"), // lô 1: 100 @ 50k
      tx("buy", "2024-03-20", "100", "60000"), // lô 2: 100 @ 60k
      tx("sell", "2024-06-15", "120", "70000"), // bán 120 → khớp 100@50k + 20@60k
    ];
    const r = computeTaxReport(txs);
    expect(r.years).toHaveLength(1);
    const y = r.years[0];
    // sellProceeds = 120 × 70k = 8,400,000
    expect(y.sellProceeds).toBe(8_400_000);
    // cost basis FIFO = 100×50k + 20×60k = 5,000,000 + 1,200,000 = 6,200,000
    // realizedPnl = 8,400,000 − 6,200,000 = 2,200,000
    expect(y.realizedPnl).toBe(2_200_000);
    // lô 2 còn 80 chưa khớp
    expect(r.openLots).toBe(1);
  });

  it("AC1: FIFO sang năm — bán năm sau khớp lot năm trước; pnl ghi vào NĂM BÁN", () => {
    const txs = [
      tx("buy", "2024-05-01", "100", "40000"),
      tx("sell", "2025-02-10", "60", "50000"), // bán 60 @ 50k khớp lot 2024
    ];
    const r = computeTaxReport(txs);
    // 2024 (buy) + 2025 (sell) đều có transaction → 2 row (năm có dữ liệu)
    expect(r.years.map((y) => y.year)).toEqual([2024, 2025]);
    const y = r.years[1];
    expect(y.year).toBe(2025);
    expect(y.sellProceeds).toBe(3_000_000);
    // cost = 60 × 40k = 2,400,000 → pnl = 600,000
    expect(y.realizedPnl).toBe(600_000);
    // 2024 (chỉ buy) — sellProceeds/dividends 0
    expect(r.years[0].sellProceeds).toBe(0);
    expect(r.openLots).toBe(1); // còn 40 @ 40k
  });

  it("AC2: tax0_1 = 0.1% × tổng sellProceeds trong năm", () => {
    const txs = [
      tx("sell", "2025-03-01", "100", "50000", "15000"),
      tx("sell", "2025-06-20", "50", "60000", "10000"),
    ];
    const r = computeTaxReport(txs);
    const y = r.years[0];
    expect(y.sellProceeds).toBe(5_000_000 + 3_000_000);
    expect(y.tax0_1).toBeCloseTo(8_000_000 * 0.001, 6);
  });

  it("AC3: dividend 2 cách ghi (qty null → price; qty set → qty×price) + fee mọi tx", () => {
    const txs = [
      tx("dividend", "2025-04-01", null, "2000000"), // amount = price = 2M
      tx("dividend", "2025-09-01", "1000", "15000"), // 1000 × 15k = 15M
      tx("buy", "2025-02-01", "1000", "50000", "50000"), // fee 50k
      tx("sell", "2025-08-01", "500", "55000", "25000"), // fee 25k
    ];
    const r = computeTaxReport(txs);
    const y = r.years[0];
    expect(y.dividends).toBe(2_000_000 + 15_000_000);
    expect(y.fees).toBe(50_000 + 25_000);
  });

  it("năm không giao dịch → không có row; năm nhiều năm sort tăng dần", () => {
    const txs = [
      tx("buy", "2023-01-01", "100", "10000"),
      tx("sell", "2025-01-01", "100", "20000"),
    ];
    const r = computeTaxReport(txs);
    // 2023 chỉ buy → không sellProceeds/dividends/fees>0? — acc vẫn tạo (fee 0)
    // nhưng spec: năm có dữ liệu = năm có transaction → 2023 + 2025
    expect(r.years.map((y) => y.year)).toEqual([2023, 2025]);
    expect(r.years[0].sellProceeds).toBe(0); // 2023 không bán
    expect(r.years[1].realizedPnl).toBe(1_000_000); // 2025 bán 100@20k, cost 100@10k
  });

  it("sell nhiều hơn buy (vượt trần) — phần thừa cost 0, pnl vẫn tính; fee lẻ cũng tổng đúng", () => {
    const txs = [
      tx("buy", "2025-01-01", "10", "10000", "0.5"),
      tx("sell", "2025-02-01", "15", "12000", "0.25"), // 15 > 10 buy — 5 cuối cost 0
    ];
    const r = computeTaxReport(txs);
    const y = r.years[0];
    // proceeds = 15×12k = 180,000; cost = 10×10k = 100,000 → pnl 80,000
    expect(y.realizedPnl).toBe(80_000);
    expect(y.fees).toBe(0.75);
    expect(y.tax0_1).toBeCloseTo(180, 6);
  });

  it("đa năm + FIFO phức tạp: pnl chia đúng năm bán, realizedPnl cộng dồn nhiều sell", () => {
    const txs = [
      tx("buy", "2024-01-01", "200", "10000"),
      tx("sell", "2024-06-01", "100", "15000"), // pnl = 100×15k − 100×10k = 500k
      tx("sell", "2025-03-01", "100", "20000"), // pnl = 100×20k − 100×10k = 1M
    ];
    const r = computeTaxReport(txs);
    const [y2024, y2025] = r.years;
    expect(y2024.realizedPnl).toBe(500_000);
    expect(y2025.realizedPnl).toBe(1_000_000);
    expect(r.openLots).toBe(0);
  });
});
