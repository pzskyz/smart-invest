// Chỉ báo bối cảnh (03/12): ngưỡng, dữ liệu cũ → không nghiêng, áp trong dải + tổng 100, deny-list.
import { describe, expect, it } from "vitest";
import type { PriceSeries } from "@smart-invest/shared";
import {
  applyContextTilts,
  computeContextIndicators,
  CONTEXT_STALE_DAYS,
  MA_WINDOW,
  USD_LOOKBACK,
} from "../src/context-indicators.js";
import { ALLOCATION_TEMPLATES } from "../src/allocation-templates.js";

const NOW = new Date("2026-12-04T00:00:00Z");
function series(ticker: string, closes: number[], end = "2026-12-03"): PriceSeries {
  const t = new Date(end + "T00:00:00Z");
  t.setUTCDate(t.getUTCDate() - closes.length + 1);
  return {
    ticker,
    rows: closes.map((c) => {
      const d = t.toISOString().slice(0, 10);
      t.setUTCDate(t.getUTCDate() + 1);
      return { date: d, close: c, open: c, high: c, low: c, volume: 0 } as PriceSeries["rows"][number];
    }),
  };
}
function data(o: { vix?: number; vnLast?: number; usdChg?: number; end?: string } = {}): Map<string, PriceSeries> {
  const vn = Array.from({ length: MA_WINDOW + 5 }, () => 1000);
  vn[vn.length - 1] = o.vnLast ?? 1100;
  const usd = Array.from({ length: USD_LOOKBACK + 1 }, () => 25000);
  usd[usd.length - 1] = 25000 * (1 + (o.usdChg ?? 0));
  return new Map([
    ["VIX", series("VIX", [15, o.vix ?? 18], o.end)],
    ["VNINDEX", series("VNINDEX", vn, o.end)],
    ["USDVND", series("USDVND", usd, o.end)],
  ]);
}
const byId = (xs: ReturnType<typeof computeContextIndicators>) => Object.fromEntries(xs.map((x) => [x.id, x]));

describe("computeContextIndicators", () => {
  it("bình thường → không chỉ báo nào bật", () => {
    const r = byId(computeContextIndicators(data(), NOW));
    expect([r.vix_cao!.active, r.vn_duoi_ma200!.active, r.usd_tang!.active]).toEqual([false, false, false]);
  });
  it("VIX > 25, VN-Index dưới MA200, USD/VND +3% → cả 3 bật, có số trong câu", () => {
    const r = byId(computeContextIndicators(data({ vix: 30, vnLast: 900, usdChg: 0.03 }), NOW));
    expect(r.vix_cao!.active).toBe(true);
    expect(r.vix_cao!.text).toContain("VIX 30,0");
    expect(r.vn_duoi_ma200!.active).toBe(true);
    expect(r.vn_duoi_ma200!.value!).toBeLessThan(0);
    expect(r.usd_tang!.active).toBe(true);
    expect(r.usd_tang!.text).toContain("+3,0%");
  });
  it("biên: VIX đúng 25 / USD đúng +2% → không bật", () => {
    const r = byId(computeContextIndicators(data({ vix: 25, usdChg: 0.02 }), NOW));
    expect(r.vix_cao!.active).toBe(false);
    expect(r.usd_tang!.active).toBe(false);
  });
  it(`dữ liệu cũ hơn ${CONTEXT_STALE_DAYS} ngày → stale, không bật`, () => {
    const r = byId(computeContextIndicators(data({ vix: 40, vnLast: 800, usdChg: 0.1, end: "2026-11-01" }), NOW));
    for (const i of Object.values(r)) {
      expect(i.stale).toBe(true);
      expect(i.active).toBe(false);
      expect(i.text).toContain("Dữ liệu cũ");
    }
  });
  it("thiếu dữ liệu → không lỗi, không bật", () => {
    const r = computeContextIndicators(new Map(), NOW);
    expect(r).toHaveLength(3);
    expect(r.every((i) => !i.active)).toBe(true);
  });
  it("không chữ khuyến nghị giao dịch", () => {
    const all = JSON.stringify(computeContextIndicators(data({ vix: 30, vnLast: 900, usdChg: 0.03 }), NOW)).toLowerCase();
    expect(all).not.toMatch(/(?<![\p{L}])(mua|bán|nên|khuyến nghị)(?![\p{L}])/u);
  });
});

describe("applyContextTilts", () => {
  it("mọi bậc × cả 3 chỉ báo bật × có/không crypto → trong dải + tổng 100", () => {
    const inds = computeContextIndicators(data({ vix: 30, vnLast: 900, usdChg: 0.03 }), NOW);
    for (const t of ALLOCATION_TEMPLATES)
      for (const noCrypto of [false, true]) {
        const rs = t.ranges.filter((r) => !(noCrypto && r.assetClass === "crypto"));
        const s = rs.reduce((a, r) => a + (r.min + r.max) / 2, 0);
        const w = rs.map((r) => ({ assetClass: r.assetClass, weight: (((r.min + r.max) / 2) / s) * 100 }));
        const out = applyContextTilts(w, inds, t.ranges);
        expect(out.reduce((a, x) => a + x.weight, 0)).toBeCloseTo(100, 2);
        for (const x of out) {
          const r = t.ranges.find((y) => y.assetClass === x.assetClass)!;
          expect(x.weight).toBeGreaterThanOrEqual(r.min - 1e-3);
          expect(x.weight).toBeLessThanOrEqual(r.max + 1e-3);
        }
      }
  });
  it("Cân bằng + chỉ MA200 bật → cổ phiếu VN giảm, tiền gửi tăng đúng 5 điểm % (không chạm biên)", () => {
    const t = ALLOCATION_TEMPLATES.find((x) => x.bandId === "can_bang")!;
    const s = t.ranges.reduce((a, r) => a + (r.min + r.max) / 2, 0);
    const w = t.ranges.map((r) => ({ assetClass: r.assetClass, weight: (((r.min + r.max) / 2) / s) * 100 }));
    const inds = computeContextIndicators(data({ vnLast: 900 }), NOW);
    const out = applyContextTilts(w, inds, t.ranges);
    const g = (a: string, xs: typeof w) => xs.find((x) => x.assetClass === a)!.weight;
    expect(g("co_phieu_vn", w) - g("co_phieu_vn", out)).toBeCloseTo(5, 2);
    expect(g("tien_gui", out) - g("tien_gui", w)).toBeCloseTo(5, 2);
  });
  it("không chỉ báo nào bật → giữ nguyên", () => {
    const w = [
      { assetClass: "tien_gui" as const, weight: 60 },
      { assetClass: "co_phieu_vn" as const, weight: 40 },
    ];
    expect(applyContextTilts(w, computeContextIndicators(data(), NOW), [])).toEqual(w);
  });
});
