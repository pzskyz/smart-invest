// si-assets-4 (D2) — sản phẩm đầu tư tham khảo: số lấy từ dataset có nguồn/kỳ; thiếu dữ liệu → null + lý do;
// không lời khuyên (deny-list); không cổ phiếu Mỹ.
import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { InvestmentProductsResponseSchema } from "@smart-invest/shared";
import { buildInvestmentProducts, multiplySeries, readCloseSeries, seriesStats, type PricePoint } from "./investment-products.js";
import { registerInvestmentProductsRoutes } from "./routes/investment-products.js";
import Fastify from "fastify";

let dir = "";

/** Chuỗi giá tăng đều theo năm: close(d) = start × (1 + r)^(năm). */
function series(start: number, annualPct: number, from = "2020-01-01", days = 365 * 5): string[] {
  const rows = [`date,ticker,close,open,high,low,volume`];
  const t0 = new Date(from).getTime();
  for (let i = 0; i <= days; i += 7) {
    const years = i / 365.25;
    rows.push(`${new Date(t0 + i * 86_400_000).toISOString().slice(0, 10)},X,${(start * (1 + annualPct / 100) ** years).toFixed(4)},0,0,0,0`);
  }
  return rows;
}

beforeAll(async () => {
  dir = await fs.mkdtemp(join(tmpdir(), "si-products-"));
  await fs.writeFile(join(dir, "vnindex.csv"), series(1000, 10).join("\n") + "\n");
  await fs.writeFile(join(dir, "vn30.csv"), series(900, 8).join("\n") + "\n");
  await fs.writeFile(join(dir, "gold_gc.csv"), series(1500, 6).join("\n") + "\n");
  await fs.writeFile(join(dir, "usdvnd.csv"), series(23000, 1).join("\n") + "\n");
  await fs.writeFile(join(dir, "btc_usd.csv"), series(30000, 40).join("\n") + "\n");
  // ETH: trùng ngày (như crypto_btc.csv thật: 2 dòng cùng ngày) + chỉ ~1 năm.
  await fs.writeFile(join(dir, "crypto_eth.csv"), [...series(2000, 20, "2025-12-01", 360), "2025-12-01,X,2100,0,0,0,0"].join("\n") + "\n");
  // Tệp hỏng: thiếu cột giá / dòng không hợp lệ.
  await fs.writeFile(join(dir, "broken.csv"), "date,ticker,close\n2020-01-01,X,abc\n2020-01-02,X,-5\n");
});

afterAll(async () => {
  await fs.rm(dir, { recursive: true, force: true });
});

describe("seriesStats — CAGR / biến động / sụt giảm tối đa", () => {
  it("chuỗi tăng đều 10%/năm trong 5 năm → CAGR ≈ 10%", async () => {
    const st = seriesStats(await readCloseSeries(dir, "vnindex.csv"), 52)!;
    expect(st.cagrPct).toBeCloseTo(10, 1);
    expect(st.volatilityPct).toBeLessThan(0.5); // gần như không biến động
    expect(st.maxDrawdownPct).toBeCloseTo(0, 6);
    expect(st.observations).toBeGreaterThan(200);
    expect(st.from).toBe("2020-01-01");
  });

  it("chuỗi quá ngắn (< 90 ngày) hoặc 1 điểm → null (không bịa số)", () => {
    const short: PricePoint[] = [{ date: "2026-01-01", close: 100 }, { date: "2026-02-01", close: 110 }];
    expect(seriesStats(short, 252)).toBeNull();
    expect(seriesStats([{ date: "2026-01-01", close: 100 }], 252)).toBeNull();
  });

  it("sụt giảm tối đa tính từ đỉnh", () => {
    const pts: PricePoint[] = [
      { date: "2024-01-01", close: 100 },
      { date: "2024-04-01", close: 120 },
      { date: "2024-07-01", close: 90 }, // −25% từ đỉnh 120
      { date: "2025-07-01", close: 130 },
    ];
    const st = seriesStats(pts, 252)!;
    expect(st.maxDrawdownPct).toBeCloseTo(-25, 6);
  });
});

describe("readCloseSeries / multiplySeries", () => {
  it("bỏ dòng không hợp lệ, trùng ngày lấy dòng cuối, tệp thiếu → rỗng", async () => {
    expect(await readCloseSeries(dir, "broken.csv")).toEqual([]);
    expect(await readCloseSeries(dir, "khong-ton-tai.csv")).toEqual([]);
    const eth = await readCloseSeries(dir, "crypto_eth.csv");
    expect(eth.filter((p) => p.date === "2025-12-01")).toHaveLength(1);
    expect(eth[0]).toEqual({ date: "2025-12-01", close: 2100 }); // dòng cuối cùng của ngày đó
  });

  it("nhân hai chuỗi theo ngày chung", () => {
    const a: PricePoint[] = [{ date: "2026-01-01", close: 2 }, { date: "2026-01-02", close: 3 }];
    const b: PricePoint[] = [{ date: "2026-01-02", close: 10 }, { date: "2026-01-03", close: 20 }];
    expect(multiplySeries(a, b)).toEqual([{ date: "2026-01-02", close: 30 }]);
  });
});

describe("buildInvestmentProducts", () => {
  it("đúng shape theo schema dùng chung", async () => {
    const res = await buildInvestmentProducts(dir, new Date("2026-12-05T00:00:00Z"));
    expect(InvestmentProductsResponseSchema.safeParse(res).success).toBe(true);
    expect(res.generatedAt).toBe("2026-12-05T00:00:00.000Z");
  });

  it("sản phẩm có dữ liệu: CAGR đúng theo dataset, kèm kỳ + nguồn + ngày", async () => {
    const { products } = await buildInvestmentProducts(dir);
    const vn = products.find((p) => p.id === "vnindex")!;
    expect(vn.avgReturnPct).toBeCloseTo(10, 1);
    expect(vn.period).toEqual({ from: "2020-01-01", to: vn.asOf });
    expect(vn.source).toContain("vnindex.csv");
    expect(vn.volatilityPct).not.toBeNull();
    expect(vn.maxDrawdownPct).toBeCloseTo(0, 1);
    expect(vn.nullReason).toBeNull();

    const gold = products.find((p) => p.id === "gold-world-vnd")!;
    // Vàng USD +6%/năm, tỷ giá +1%/năm → VND ≈ 7,06%/năm
    expect(gold.avgReturnPct).toBeGreaterThan(6.8);
    expect(gold.avgReturnPct).toBeLessThan(7.3);
    expect(gold.riskNote).toContain("chưa gồm chênh lệch giá vàng trong nước");

    const btc = products.find((p) => p.id === "btc")!;
    expect(btc.avgReturnPct).toBeCloseTo(40, 0);
    expect(btc.source).toContain("USD");
  });

  it("kỳ dữ liệu dưới 3 năm → riskNote ghi rõ 'kỳ dữ liệu ngắn'", async () => {
    const { products } = await buildInvestmentProducts(dir);
    const eth = products.find((p) => p.id === "eth")!;
    expect(eth.avgReturnPct).not.toBeNull();
    expect(eth.riskNote).toContain("Kỳ dữ liệu ngắn");
    expect(products.find((p) => p.id === "vnindex")!.riskNote).not.toContain("Kỳ dữ liệu ngắn");
  });

  it("tiền gửi: lãi suất niêm yết bình quân 12 tháng (không phải CAGR), có ngày + nguồn", async () => {
    const { products } = await buildInvestmentProducts(dir);
    const dep = products.find((p) => p.id === "term-deposit-12m")!;
    expect(dep.method).toContain("Lãi suất niêm yết");
    expect(dep.avgReturnPct).toBeGreaterThan(3);
    expect(dep.avgReturnPct).toBeLessThan(8);
    expect(dep.asOf).toBe(dep.period!.to);
    expect(dep.volatilityPct).toBeNull();
  });

  it("không đủ dữ liệu → avgReturnPct null + lý do (không bịa số)", async () => {
    const { products } = await buildInvestmentProducts(dir);
    for (const id of ["open-end-fund-etf", "bond", "real-estate"]) {
      const p = products.find((x) => x.id === id)!;
      expect(p.avgReturnPct).toBeNull();
      expect(p.period).toBeNull();
      expect(p.nullReason).toBeTruthy();
    }
  });

  it("thiếu hẳn tệp dữ liệu → sản phẩm tương ứng null + lý do nêu tên tệp", async () => {
    const empty = await fs.mkdtemp(join(tmpdir(), "si-products-empty-"));
    try {
      const { products } = await buildInvestmentProducts(empty);
      const vn = products.find((p) => p.id === "vnindex")!;
      expect(vn.avgReturnPct).toBeNull();
      expect(vn.nullReason).toContain("vnindex.csv");
    } finally {
      await fs.rm(empty, { recursive: true, force: true });
    }
  });

  it("KHÔNG có cổ phiếu Mỹ / trái phiếu Mỹ / hàng hoá", async () => {
    const { products } = await buildInvestmentProducts(dir);
    const text = products.map((p) => `${p.name} ${p.source}`).join(" ").toLowerCase();
    for (const banned of ["s&p", "sp500", "nasdaq", "dow jones", "treasury", "t_bill", "brent", "wti", "copper"]) {
      expect(text).not.toContain(banned);
    }
  });

  it("deny-list: không lời khuyên, không giá mục tiêu, không xếp hạng", async () => {
    const { products, disclaimer } = await buildInvestmentProducts(dir);
    // Mọi trường nội dung của sản phẩm — không được chứa từ khuyên/đánh giá.
    const banned = /mua|bán|\bnên\b|khuyến nghị|giá mục tiêu|tốt nhất|sinh lời cao|an toàn nhất|ưu tiên/i;
    for (const p of products) {
      for (const field of [p.name, p.kind, p.method, p.source, p.riskNote, p.liquidity, p.nullReason ?? "", p.prefill.name]) {
        expect(field, `${p.id}: ${field}`).not.toMatch(banned);
      }
    }
    // Disclaimer thì được nhắc "khuyến nghị" nhưng phải ở dạng phủ định, và phải có "kết quả quá khứ".
    expect(disclaimer).toMatch(/kết quả quá khứ/i);
    expect(disclaimer).toMatch(/KHÔNG phải khuyến nghị đầu tư/);
    expect(disclaimer).not.toMatch(/khuyến nghị (mua|bán|nên)/i);
  });

  it("thứ tự theo loại tài sản: tiền gửi → vàng → chứng khoán → crypto → bất động sản", async () => {
    const { products } = await buildInvestmentProducts(dir);
    const order = ["cash", "gold", "securities", "crypto", "real_estate"];
    const idx = products.map((p) => order.indexOf(p.assetClassCode));
    expect(idx).toEqual([...idx].sort((a, b) => a - b));
    expect(products[0]!.id).toBe("term-deposit-12m");
  });
});

describe("GET /api/investment-products", () => {
  it("trả 200 đúng schema (dữ liệu tham chiếu chung, không cần userId)", async () => {
    const app = Fastify();
    registerInvestmentProductsRoutes(app, { dataDir: dir });
    const res = await app.inject({ method: "GET", url: "/api/investment-products" });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(InvestmentProductsResponseSchema.safeParse(body).success).toBe(true);
    expect(body.products.length).toBeGreaterThanOrEqual(9);
    await app.close();
  });
});
