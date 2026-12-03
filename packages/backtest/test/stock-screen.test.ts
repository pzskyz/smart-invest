import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  BETA_LIMITS,
  LIQUIDITY_MIN_VND,
  LIQUIDITY_MIN_VND_NEEDS_CASH,
  SCREEN_LOOKBACK_SESSIONS,
  STOCK_SCREEN_DISCLAIMER,
  maxDrawdownOf,
  measureStock,
  parseIndexCsv,
  parseStocksCsv,
  parseUniverseCsv,
  screenStocks,
  type StockBar,
} from "../src/stock-screen.js";
import type { FitProfile } from "../src/channel-fit.js";

/** N ngày liên tiếp (lịch, đủ cho test — engine chỉ cần khóa ngày khớp nhau) */
function days(n: number): string[] {
  const out: string[] = [];
  const t = new Date("2022-01-03T00:00:00Z");
  for (let i = 0; i < n; i++) {
    out.push(t.toISOString().slice(0, 10));
    t.setUTCDate(t.getUTCDate() + 1);
  }
  return out;
}
/** Chỉ số: lợi suất xen kẽ +a / −a */
function indexSeries(ds: string[], a: number): Map<string, number> {
  const m = new Map<string, number>();
  let p = 1000;
  ds.forEach((d, i) => {
    if (i > 0) p *= 1 + (i % 2 ? a : -a);
    m.set(d, p);
  });
  return m;
}
/** Mã = beta × lợi suất chỉ số (khớp từng ngày) */
function stockFromIndex(ds: string[], idx: Map<string, number>, beta: number, value = 1e11): StockBar[] {
  const bars: StockBar[] = [];
  let p = 50_000;
  ds.forEach((d, i) => {
    if (i > 0) p *= 1 + beta * (idx.get(d)! / idx.get(ds[i - 1]!)! - 1);
    bars.push({ date: d, adjClose: p, value });
  });
  return bars;
}
const profile = (o: Partial<FitProfile> = {}): FitProfile => ({
  bandId: "chu_dong",
  volTolerance: null,
  horizonUnderOneYear: false,
  needsLiquidity: false,
  constraints: [],
  ...o,
});

describe("maxDrawdownOf", () => {
  it("đỉnh → đáy sâu nhất", () => {
    expect(maxDrawdownOf([100, 120, 60, 90, 130, 104])).toBeCloseTo(0.5, 12);
    expect(maxDrawdownOf([1, 2, 3])).toBe(0);
  });
});

describe("measureStock", () => {
  const ds = days(400);
  const idx = indexSeries(ds, 0.01);
  it("beta đúng hệ số nhân, vol = |a|·β·√252 (xấp xỉ)", () => {
    const m = measureStock(stockFromIndex(ds, idx, 1.5), idx);
    expect(m.beta).toBeCloseTo(1.5, 6);
    expect(m.volAnn!).toBeCloseTo(0.015 * Math.sqrt(252), 2);
    expect(m.sessions).toBe(400);
  });
  it("chỉ lấy cửa sổ SCREEN_LOOKBACK_SESSIONS phiên gần nhất", () => {
    const long = days(SCREEN_LOOKBACK_SESSIONS + 100);
    const li = indexSeries(long, 0.01);
    // 100 phiên đầu sụt 90% — nằm ngoài cửa sổ nên không vào maxDrawdown
    const bars = stockFromIndex(long, li, 1).map((b, i) => (i < 100 ? { ...b, adjClose: b.adjClose * (10 - i * 0.09) } : b));
    const m = measureStock(bars, li);
    expect(m.sessions).toBe(SCREEN_LOOKBACK_SESSIONS);
    expect(m.from).toBe(long[100]);
    expect(m.maxDrawdown!).toBeLessThan(0.05);
  });
  it("thanh khoản = trung vị giá trị khớp 60 phiên cuối", () => {
    const bars = stockFromIndex(ds, idx, 1).map((b, i) => ({ ...b, value: i >= 340 ? (i % 2 ? 3e10 : 1e10) : 9e12 }));
    expect(measureStock(bars, idx).liquidityVnd).toBe(2e10);
  });
  it("dưới 240 phiên → chưa đo vol/dd/beta", () => {
    const short = days(200);
    const m = measureStock(stockFromIndex(short, indexSeries(short, 0.01), 1), indexSeries(short, 0.01));
    expect(m.volAnn).toBeNull();
    expect(m.maxDrawdown).toBeNull();
    expect(m.beta).toBeNull();
    expect(m.liquidityVnd).toBe(1e11);
  });
  it("12 tháng tệ nhất từ cửa sổ trượt 252 phiên", () => {
    const d = days(300);
    const bars = d.map((x, i) => ({ date: x, adjClose: i < 100 ? 100 : 70, value: 1e11 }));
    expect(measureStock(bars, new Map()).worstYear!).toBeCloseTo(-0.3, 12);
    expect(measureStock(bars, new Map()).beta).toBeNull(); // không có chỉ số
  });
});

describe("screenStocks", () => {
  const ds = days(400);
  const idx = indexSeries(ds, 0.01);
  const universe = [
    { symbol: "ZZZ", exchange: "HOSE", sector: "Công nghệ" },
    { symbol: "AAA", exchange: "HOSE", sector: "Ngân hàng" },
    { symbol: "NEW", exchange: "HOSE", sector: "Ngân hàng" },
  ];
  const prices = new Map<string, StockBar[]>([
    ["AAA", stockFromIndex(ds, idx, 0.5)],
    ["ZZZ", stockFromIndex(ds, idx, 1.4, 1e10)],
    ["NEW", stockFromIndex(days(100), indexSeries(days(100), 0.01), 1)],
  ]);

  it("thứ tự A→Z (không xếp hạng), nhãn + lý do có số", () => {
    const r = screenStocks({ profile: profile(), universe, prices, index: idx });
    expect(r.items.map((i) => i.symbol)).toEqual(["AAA", "NEW", "ZZZ"]);
    const a = r.items[0]!;
    expect(a.label).toBe("trong_nguong");
    expect(a.checks.map((c) => c.id)).toEqual(["sut_giam", "beta", "thanh_khoan"]);
    expect(a.checks[1]!.text).toBe("Beta so với VN30 0,50 ≤ mức 1,5 của bậc Chủ động");
    // ZZZ: beta 1,4 ≤ 1,5 nhưng thanh khoản 10 tỷ < 20 tỷ
    const z = r.items[2]!;
    expect(z.label).toBe("vuot_nguong");
    expect(z.checks.find((c) => c.id === "thanh_khoan")).toMatchObject({ pass: false });
    expect(r.items[1]!.label).toBe("chua_du_du_lieu");
    expect(r.counts).toEqual({ trong_nguong: 1, vuot_nguong: 1, chua_du_du_lieu: 1, loai_theo_rang_buoc: 0 });
    expect(r.summaryNote).toBeNull();
    expect(r.disclaimer).toBe(STOCK_SCREEN_DISCLAIMER);
  });

  it("bậc thấp: beta + biến động người dùng chọn chặt hơn → vượt ngưỡng + câu tóm tắt", () => {
    const r = screenStocks({ profile: profile({ bandId: "can_bang", volTolerance: 0.05 }), universe, prices, index: idx });
    expect(r.thresholds.betaLimit).toBe(BETA_LIMITS.can_bang);
    const a = r.items[0]!;
    expect(a.checks.find((c) => c.id === "bien_dong")).toMatchObject({ pass: false });
    expect(a.label).toBe("vuot_nguong");
    expect(r.counts.trong_nguong).toBe(0);
    expect(r.summaryNote).toContain("Không mã nào nằm trong mọi ngưỡng của bậc Cân bằng");
  });

  it("cần rút tiền thường xuyên → ngưỡng thanh khoản cao hơn", () => {
    expect(screenStocks({ profile: profile(), universe, prices, index: idx }).thresholds.liquidityMinVnd).toBe(LIQUIDITY_MIN_VND);
    const r = screenStocks({ profile: profile({ needsLiquidity: true }), universe, prices, index: idx });
    expect(r.thresholds.liquidityMinVnd).toBe(LIQUIDITY_MIN_VND_NEEDS_CASH);
    expect(r.items[0]!.checks.find((c) => c.id === "thanh_khoan")!.text).toContain("(bạn cần rút tiền thường xuyên)");
  });

  it("thời hạn < 1 năm thêm kiểm 12 tháng tệ nhất", () => {
    const r = screenStocks({ profile: profile({ horizonUnderOneYear: true }), universe, prices, index: idx });
    expect(r.items[0]!.checks.map((c) => c.id)).toContain("thoi_han");
  });

  it("ràng buộc không cổ phiếu đơn lẻ → mọi mã 'loại theo lựa chọn', không có kiểm", () => {
    const r = screenStocks({ profile: profile({ constraints: ["không cổ phiếu đơn lẻ"] }), universe, prices, index: idx });
    expect(r.items.every((i) => i.label === "loai_theo_rang_buoc" && i.checks.length === 0)).toBe(true);
    expect(r.summaryNote).toContain("không muốn cổ phiếu đơn lẻ");
  });

  it("trùng ngành: lưu ý khi ngành ≥ 40% phần cổ phiếu đang có — KHÔNG đổi nhãn", () => {
    const holdings = new Map([["AAA", 6e7], ["ZZZ", 4e7], ["NGOAI", 9e9]]);
    const r = screenStocks({ profile: profile(), universe, prices, index: idx, holdings });
    expect(r.mySectorShares).toEqual([
      { sector: "Công nghệ", share: 0.4 },
      { sector: "Ngân hàng", share: 0.6 },
    ]);
    const a = r.items[0]!;
    expect(a.inMyPortfolio).toBe(true);
    expect(a.label).toBe("trong_nguong");
    expect(a.notes[0]).toBe("Ngành Ngân hàng đã chiếm 60% phần cổ phiếu bạn đang có (lưu ý mức tập trung, không đổi nhãn).");
    expect(r.items[1]!.inMyPortfolio).toBe(false);
  });

  it("không chữ khuyến nghị mua/bán trong mọi chuỗi trả về", () => {
    const all = [true, false].flatMap((liq) =>
      (["bao_thu", "chu_dong"] as const).map((b) =>
        JSON.stringify(screenStocks({ profile: profile({ bandId: b, needsLiquidity: liq, horizonUnderOneYear: true, volTolerance: 0.1 }), universe, prices, index: idx, holdings: new Map([["AAA", 1]]) })),
      ),
    ).join(" ").toLowerCase();
    for (const w of ["nên mua", "nên bán", "khuyến nghị mua", "giá mục tiêu", "xếp hạng cao", "tín hiệu mua"]) expect(all).not.toContain(w);
  });
});

describe("theo khẩu vị", () => {
  const ds = days(400);
  const idx = indexSeries(ds, 0.01);
  const universe = [{ symbol: "AAA", exchange: "HOSE", sector: "Ngân hàng" }];
  const prices = new Map([["AAA", stockFromIndex(ds, idx, 0.5)]]);
  it("mỗi bậc có câu dẫn riêng; Bảo thủ/Thận trọng hoặc 0 mã trong ngưỡng → thu gọn; còn lại → bảng", () => {
    const view = (bandId: FitProfile["bandId"], o: Partial<FitProfile> = {}) =>
      screenStocks({ profile: profile({ bandId, ...o }), universe, prices, index: idx });
    const guides = new Set((["bao_thu", "than_trong", "can_bang", "tang_truong", "chu_dong"] as const).map((b) => view(b).guide));
    expect(guides.size).toBe(5);
    expect(view("bao_thu").defaultView).toBe("collapsed");
    expect(view("than_trong").defaultView).toBe("collapsed");
    expect(view("chu_dong").defaultView).toBe("table");
    expect(view("chu_dong", { volTolerance: 0.01 }).defaultView).toBe("collapsed"); // 0 mã trong ngưỡng
    expect(view("chu_dong", { constraints: ["không cổ phiếu đơn lẻ"] }).defaultView).toBe("collapsed");
    for (const g of guides) expect(g).not.toMatch(/(?<![\p{L}])(mua|bán|nên|khuyến nghị)(?![\p{L}])/iu);
  });
});

describe("parse CSV", () => {
  it("universe + stocks + index", () => {
    const u = parseUniverseCsv("symbol,exchange,icb_code,sector,list_source,fetched_at\nfpt,HOSE,9537,Công nghệ,ssi-iboard,2026-12-03T14:00:00Z\n");
    expect(u).toEqual({ universe: [{ symbol: "FPT", exchange: "HOSE", sector: "Công nghệ" }], fetchedAt: "2026-12-03T14:00:00Z", listSource: "ssi-iboard" });
    const s = parseStocksCsv("date,ticker,close,adj_close,value\n2026-12-02,FPT,45100,45100.00,1000\n2026-12-03,FPT,45600,45600.00,2000\n2026-12-03,X,0,0,1\n");
    expect(s.get("FPT")).toEqual([
      { date: "2026-12-02", adjClose: 45100, value: 1000, close: 45100 },
      { date: "2026-12-03", adjClose: 45600, value: 2000, close: 45600 },
    ]);
    expect(s.has("X")).toBe(false);
    expect(parseIndexCsv("date,ticker,close,open\n2026-12-03,VN30,1753.24,1\n").get("2026-12-03")).toBe(1753.24);
  });
});

describe("dữ liệu thật research/data (vn30_universe + vn30_stocks + vn30)", () => {
  const dir = fileURLToPath(new URL("../../../research/data/", import.meta.url));
  const { universe } = parseUniverseCsv(readFileSync(dir + "vn30_universe.csv", "utf8"));
  const prices = parseStocksCsv(readFileSync(dir + "vn30_stocks.csv", "utf8"));
  const index = parseIndexCsv(readFileSync(dir + "vn30.csv", "utf8"));
  it("≥ 25 mã, mỗi mã có giá; Bảo thủ (sụt ≤ 5%) → không mã nào trong ngưỡng; số đo trong khoảng hợp lý", () => {
    expect(universe.length).toBeGreaterThanOrEqual(25);
    for (const u of universe) expect(prices.get(u.symbol)?.length ?? 0).toBeGreaterThan(0);
    const r = screenStocks({ profile: profile({ bandId: "bao_thu", volTolerance: 0.05 }), universe, prices, index });
    expect(r.counts.trong_nguong).toBe(0);
    for (const i of r.items) {
      if (i.measure.volAnn === null) continue;
      expect(i.measure.volAnn).toBeGreaterThan(0.05);
      expect(i.measure.volAnn).toBeLessThan(1.5);
      expect(i.measure.maxDrawdown!).toBeLessThan(0.95);
      expect(i.measure.beta!).toBeGreaterThan(-0.5);
      expect(i.measure.beta!).toBeLessThan(3);
    }
    // giá điều chỉnh: biên độ HOSE ±7% (UPCoM ±15%, ngày đầu niêm yết ±20%) → phiên |r| > 15% chỉ là ngoại lệ hiếm.
    // Nếu đọc nhầm giá THÔ (chưa khử chia cổ tức) sẽ có hàng chục phiên như vậy (ACB −18,5% ngày 02/06/2022…).
    let jumps = 0;
    for (const bars of prices.values()) for (let k = 1; k < bars.length; k++) if (Math.abs(bars[k]!.adjClose / bars[k - 1]!.adjClose - 1) > 0.15) jumps++;
    expect(jumps).toBeLessThanOrEqual(3);
  });
});
