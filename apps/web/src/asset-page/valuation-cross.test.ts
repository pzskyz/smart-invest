import { describe, expect, it } from "vitest";
import { valueItem, type ValuationTx } from "@smart-invest/shared";
import type { Transaction } from "../api";
import { calcItemSummary } from "./itemSummary";

/**
 * si-assets-2 (D4) — TEST CHÉO: trang Tài sản (calcItemSummary) ≡ valueItem (packages/shared)
 * ≡ hình dạng dữ liệu mà API định giá thị trường trả về (computeMarketValuation → market.items).
 *
 * API có test chéo riêng trên DB thật (apps/api/src/routes/market-valuation.test.ts). Test này
 * khoá phía web: cùng một lịch sử giao dịch + giá snapshot thì số trên trang Tài sản và số API
 * trả về không thể lệch nhau.
 */

const tx = (id: number, type: string, qty: string, price: string, date: string): Transaction =>
  ({ id, itemId: 1, type, qty, price, fee: "0", date, note: null }) as unknown as Transaction;

/** Bản ghi market.items mà API trả cho 1 khoản (cùng cách map như computeMarketValuation). */
function asApiMarketItem(txs: ValuationTx[], snapshotPrice: string | null, snapshotAt: string | null) {
  const v = valueItem({ txs, snapshotPrice, snapshotAt });
  return {
    basis: v.basis,
    qtyHeld: v.qtyHeld,
    price: v.basis === "price_snapshot" ? v.price : null,
    valueNative: v.value,
    netInvestedNative: v.netInvested,
  };
}

const CASES: Array<{ name: string; txs: Transaction[]; snapshotPrice: string | null }> = [
  {
    name: "cổ phiếu có giá snapshot, đã bán bớt",
    txs: [tx(1, "buy", "100", "10000", "2025-01-10T00:00:00Z"), tx(2, "sell", "20", "12000", "2025-03-10T00:00:00Z")],
    snapshotPrice: "15000",
  },
  {
    name: "bất động sản định giá lại rồi mua thêm",
    txs: [
      tx(1, "buy", "1", "2000000000", "2025-01-10T00:00:00Z"),
      tx(2, "revaluation", "1", "2500000000", "2025-06-01T00:00:00Z"),
      tx(3, "buy", "1", "100000000", "2025-07-01T00:00:00Z"),
    ],
    snapshotPrice: null,
  },
  {
    name: "tiền gửi chưa có giá (theo vốn)",
    txs: [tx(1, "deposit", "1", "50000000", "2025-01-10T00:00:00Z")],
    snapshotPrice: null,
  },
  {
    name: "có mã nhưng chưa có snapshot (theo vốn)",
    txs: [tx(1, "buy", "10", "1000", "2025-01-10T00:00:00Z")],
    snapshotPrice: null,
  },
];

describe("test chéo — trang Tài sản ≡ valueItem ≡ API market.items", () => {
  for (const c of CASES) {
    it(c.name, () => {
      const web = calcItemSummary(c.txs, c.snapshotPrice);
      const shared = valueItem({ txs: c.txs, snapshotPrice: c.snapshotPrice });
      const api = asApiMarketItem(c.txs, c.snapshotPrice, c.snapshotPrice ? "2026-12-01T00:00:00Z" : null);

      // Trang Tài sản lấy thẳng số từ valueItem (không tính lại).
      expect({ qtyHeld: web.qtyHeld, value: web.currentValue, price: web.currentPrice, cost: web.totalCost, pnl: web.totalPnl })
        .toEqual({ qtyHeld: shared.qtyHeld, value: shared.value, price: shared.price, cost: shared.costBasis, pnl: shared.pnl });
      // Số API trả cho cùng dữ liệu.
      expect({ qtyHeld: api.qtyHeld, valueNative: api.valueNative }).toEqual({ qtyHeld: web.qtyHeld, valueNative: web.currentValue });
      expect(api.netInvestedNative).toBe(shared.netInvested);
      expect(api.basis).toBe(shared.basis);
    });
  }
});
