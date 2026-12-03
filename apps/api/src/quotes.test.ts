// si-market-valuation — nguồn giá FireAnt: bắt buộc startDate/endDate, đơn vị nghìn VND → × 1000,
// mảng rỗng (vd crypto) → chuyển sang nguồn kế thay vì trả "không có giá".
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchQuoteMultiSource, resetCafeFBoardCache } from "./quotes.js";

function stub(handler: (url: string) => unknown) {
  const fn = vi.fn(async (url: string | URL | Request) => ({ ok: true, status: 200, json: async () => handler(String(url)) }) as unknown as Response);
  vi.stubGlobal("fetch", fn);
  return fn;
}

describe("quotes — FireAnt", () => {
  beforeEach(() => {
    process.env.FIREANT_TOKEN = "test-token";
    resetCafeFBoardCache();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.FIREANT_TOKEN;
  });

  it("giá nghìn VND → VND nguyên, lấy phiên MỚI NHẤT, URL có startDate/endDate", async () => {
    const fn = stub((url) =>
      url.includes("fireant.vn")
        ? [
            { date: "2026-12-02T00:00:00", priceClose: 44.1 },
            { date: "2026-12-03T00:00:00", priceClose: 45.6 },
          ]
        : [],
    );
    const q = await fetchQuoteMultiSource("FPT");
    expect(q).toEqual({ price: "45600", source: "fireant" });
    const url = String(fn.mock.calls[0]?.[0]);
    expect(url).toMatch(/startDate=\d{4}-\d{2}-\d{2}/);
    expect(url).toMatch(/endDate=\d{4}-\d{2}-\d{2}/);
  });

  it("FireAnt rỗng (crypto) → rơi xuống CoinGecko", async () => {
    stub((url) => {
      if (url.includes("fireant.vn")) return [];
      if (url.includes("banggia.cafef.vn")) return [];
      if (url.includes("api.coingecko.com")) return { bitcoin: { usd: 90000 } };
      return {};
    });
    expect(await fetchQuoteMultiSource("BTC")).toEqual({ price: "90000", source: "coingecko" });
  });
});
