// si-assets-3 (D3) — định giá tự động theo loại: chứng khoán / crypto / vàng.
// Nguồn giá đều là hàm giả (không gọi mạng); dữ liệu tham khảo truyền thẳng vào.
import { describe, expect, it } from "vitest";
import { createAutoPriceFetcher, FX_RATE_MAX_AGE_DAYS } from "./auto-price.js";
import { goldUnitCode, snapshotKeyFor, GOLD_UNIT_GRAMS, TROY_OUNCE_GRAMS } from "./snapshot-key.js";

const NOW = new Date("2026-12-05T03:00:00Z");
const USD = { rate: 25_985, date: "2026-12-03" };
const GOLD = { usdPerOunce: 3_685.9, date: "2026-12-03" };
const deps = {
  now: NOW,
  usdRate: USD,
  goldUsd: GOLD,
  fetchStock: async (s: string) => (s === "FPT" ? { price: "45600", source: "fireant" } : null),
  fetchCrypto: async (s: string) => (s === "BTC" ? { price: "50448", source: "coingecko" } : null),
};
const fetcher = createAutoPriceFetcher(deps);

describe("snapshotKeyFor — khoá tra cứu price_snapshot", () => {
  it("chứng khoán / crypto: mã viết hoa; không có mã → null", () => {
    expect(snapshotKeyFor({ symbol: " fpt ", classCode: "securities" })).toBe("FPT");
    expect(snapshotKeyFor({ symbol: "btc", classCode: "crypto", currency: "USD" })).toBe("BTC");
    expect(snapshotKeyFor({ symbol: null, classCode: "securities" })).toBeNull();
  });

  it("vàng: theo tiền tệ + đơn vị (không cần mã)", () => {
    expect(snapshotKeyFor({ classCode: "gold", currency: "VND", unit: "chỉ" })).toBe("GOLD_VND_CHI");
    expect(snapshotKeyFor({ classCode: "gold", currency: "SJC", unit: "lượng" })).toBe("GOLD_VND_LUONG");
    expect(snapshotKeyFor({ classCode: "gold", currency: "usd", unit: "gram" })).toBe("GOLD_USD_GRAM");
    expect(snapshotKeyFor({ classCode: "gold", currency: "VND" })).toBe("GOLD_VND_CHI"); // mặc định: chỉ
  });

  it("loại khác (bất động sản, xe…) → không định giá tự động", () => {
    expect(snapshotKeyFor({ symbol: "X", classCode: "real_estate" })).toBeNull();
    expect(snapshotKeyFor({ symbol: "X", classCode: "cash" })).toBeNull();
  });

  it("đơn vị vàng: chỉ = 3,75 g; lượng = 37,5 g; gram = 1 g", () => {
    expect(goldUnitCode("Chỉ")).toBe("CHI");
    expect(goldUnitCode("lượng")).toBe("LUONG");
    expect(goldUnitCode("g")).toBe("GRAM");
    expect(GOLD_UNIT_GRAMS.CHI).toBe(3.75);
    expect(GOLD_UNIT_GRAMS.LUONG).toBe(37.5);
  });
});

describe("createAutoPriceFetcher — chứng khoán", () => {
  it("giá VND từ nguồn, thời điểm = lúc lấy", async () => {
    expect(await fetcher({ symbol: "FPT", classCode: "securities", currency: "VND" })).toEqual({ price: "45600", source: "fireant", asOf: NOW });
  });

  it("nguồn không có giá → null (route báo 'không có dữ liệu')", async () => {
    expect(await fetcher({ symbol: "ZZZ", classCode: "securities", currency: "VND" })).toBeNull();
  });

  it("thiếu mã / tiền tệ khác VND → lỗi cụ thể", async () => {
    await expect(fetcher({ symbol: null, classCode: "securities", currency: "VND" })).rejects.toThrow(/chưa có mã chứng khoán/);
    await expect(fetcher({ symbol: "FPT", classCode: "securities", currency: "USD" })).rejects.toThrow(/chưa hỗ trợ/);
  });
});

describe("createAutoPriceFetcher — crypto", () => {
  it("khoản USD: giá USD nguyên gốc", async () => {
    expect(await fetcher({ symbol: "BTC", classCode: "crypto", currency: "USD" })).toEqual({ price: "50448", source: "coingecko", asOf: NOW });
  });

  it("khoản VND: giá USD × tỷ giá, nguồn ghi rõ ngày tỷ giá", async () => {
    expect(await fetcher({ symbol: "BTC", classCode: "crypto", currency: "VND" })).toEqual({
      price: String(Math.round(50448 * 25_985)),
      source: "coingecko×usdvnd@2026-12-03",
      asOf: NOW,
    });
  });

  it("thiếu mã → lỗi cụ thể", async () => {
    await expect(fetcher({ symbol: "", classCode: "crypto", currency: "USD" })).rejects.toThrow(/chưa có mã coin/);
  });

  it("tỷ giá quá cũ → lỗi (không ra số sai)", async () => {
    const old = createAutoPriceFetcher({ ...deps, usdRate: { rate: 25_000, date: "2026-11-01" } });
    await expect(old({ symbol: "BTC", classCode: "crypto", currency: "VND" })).rejects.toThrow(/tỷ giá USD\/VND quá cũ/);
    const none = createAutoPriceFetcher({ ...deps, usdRate: null });
    await expect(none({ symbol: "BTC", classCode: "crypto", currency: "VND" })).rejects.toThrow(/chưa có tỷ giá/);
    expect(FX_RATE_MAX_AGE_DAYS).toBe(7);
  });
});

describe("createAutoPriceFetcher — vàng", () => {
  it("VND/chỉ = GC=F × USDVND ÷ 31,1034768 g × 3,75 g", async () => {
    const q = await fetcher({ symbol: null, classCode: "gold", currency: "VND", unit: "chỉ" });
    const expected = Math.round(((3_685.9 / TROY_OUNCE_GRAMS) * 3.75) * 25_985);
    expect(q).toEqual({ price: String(expected), source: "gc-futures×usdvnd@2026-12-03/2026-12-03", asOf: new Date("2026-12-03T00:00:00Z") });
    // 3.685,9 USD/oz ≈ 11,55 triệu ₫/chỉ
    expect(expected).toBeGreaterThan(11_000_000);
    expect(expected).toBeLessThan(12_500_000);
  });

  it("lượng = 10 chỉ; gram = 1/3,75 chỉ", async () => {
    const chi = Number((await fetcher({ classCode: "gold", currency: "VND", unit: "chỉ" }))!.price);
    const luong = Number((await fetcher({ classCode: "gold", currency: "VND", unit: "lượng" }))!.price);
    const gram = Number((await fetcher({ classCode: "gold", currency: "VND", unit: "gram" }))!.price);
    // Mỗi đơn vị làm tròn riêng nên lệch tối đa vài đồng so với bội số của chỉ.
    expect(Math.abs(luong - chi * 10)).toBeLessThanOrEqual(10);
    expect(Math.abs(gram - chi / 3.75)).toBeLessThanOrEqual(1);
  });

  it("khoản USD: USD/chỉ, không nhân tỷ giá", async () => {
    const q = await fetcher({ classCode: "gold", currency: "USD", unit: "chỉ" });
    expect(q).toEqual({ price: ((3_685.9 / TROY_OUNCE_GRAMS) * 3.75).toFixed(4), source: "gc-futures@2026-12-03", asOf: new Date("2026-12-03T00:00:00Z") });
  });

  it("thời điểm của giá = ngày DỮ LIỆU (không phải lúc gọi); lấy ngày cũ hơn giữa vàng và tỷ giá", async () => {
    const q = await fetcher({ classCode: "gold", currency: "VND", unit: "chỉ" });
    expect(q!.asOf.toISOString()).toBe("2026-12-03T00:00:00.000Z");
    const older = createAutoPriceFetcher({ ...deps, usdRate: { rate: 25_985, date: "2026-12-01" } });
    const q2 = await older({ classCode: "gold", currency: "VND", unit: "chỉ" });
    expect(q2!.asOf.toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(q2!.source).toBe("gc-futures×usdvnd@2026-12-03/2026-12-01");
  });

  it("thiếu dữ liệu vàng / tỷ giá → lỗi cụ thể", async () => {
    const noGold = createAutoPriceFetcher({ ...deps, goldUsd: null });
    await expect(noGold({ classCode: "gold", currency: "VND" })).rejects.toThrow(/chưa có dữ liệu giá vàng/);
    const noRate = createAutoPriceFetcher({ ...deps, usdRate: null });
    await expect(noRate({ classCode: "gold", currency: "VND" })).rejects.toThrow(/chưa có tỷ giá/);
  });
});

describe("createAutoPriceFetcher — loại khác", () => {
  it("bất động sản / xe / tiền gửi → lỗi 'chưa định giá tự động'", async () => {
    await expect(fetcher({ classCode: "real_estate", currency: "VND" })).rejects.toThrow(/chưa định giá tự động/);
    await expect(fetcher({ classCode: "cash", currency: "VND" })).rejects.toThrow(/chưa định giá tự động/);
  });
});
