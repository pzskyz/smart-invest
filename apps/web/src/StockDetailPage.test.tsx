// @vitest-environment jsdom
// K2 — trang #/stock/<MÃ>: đọc mã từ hash, dữ kiện có nguồn + ngày, vị thế, diễn giải, tin; 404 → thông báo; theo dõi gọi PUT.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { StockDetailResponse } from "@smart-invest/shared";
import StockDetailPage, { symbolFromHash } from "./StockDetailPage";
import { DENY_ACTION, mockApi, seedAuth } from "./investor.testutil";

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
  localStorage.clear();
  window.location.hash = "";
});

const D: StockDetailResponse = {
  symbol: "AAA",
  sector: "Ngân hàng",
  exchange: "HOSE",
  facts: {
    price: { last: 20000, date: "2026-12-03", high52w: 25000, low52w: 18000, change1y: -0.1, source: "FireAnt" },
    fundamentals: { asOf: "2026-12-03", pe: 8.5, eps: 3000, marketCap: 1e14, dividendYield: 0.04, foreignOwnership: 0.2, salesTtm: 5e13, netProfitTtm: 1e13, source: "FireAnt /fundamental" },
    measure: { sessions: 756, from: "2023-11-20", to: "2026-12-03", volAnn: 0.25, maxDrawdown: 0.3, beta: 0.9, worstYear: -0.2, liquidityVnd: 1e11 },
  },
  position: { held: true, qty: 100, valueVND: 2_000_000, shareOfTotal: 0.1, shareOfVn30Holdings: 0.5, sectorShareOfVn30Holdings: 0.5, note: "Chưa tính qua ETF." },
  profileFit: { band: { id: "chu_dong", label: "Chủ động" }, label: "trong_nguong", labelText: "Trong ngưỡng hồ sơ", checks: [{ id: "beta", pass: true, text: "Beta so với VN30 0,90 ≤ mức 1,5" }] },
  sectorPeers: ["BBB"],
  news: [{ date: "2026-12-03", source: "vnexpress", headline: "AAA có tin", link: "https://example.com/a" }],
  interpretation: ["AAA chiếm 10,0% tổng tài sản đã quy đổi của bạn."],
  disclaimer: "Không giá mục tiêu, không phải tư vấn đầu tư.",
};

describe("StockDetailPage", () => {
  it("symbolFromHash", () => {
    expect(symbolFromHash("#/stock/fpt")).toBe("FPT");
    expect(symbolFromHash("#/stock-screen")).toBeNull();
  });
  it("render dữ kiện (nguồn + ngày), vị thế, diễn giải, tin; không chữ hành động", async () => {
    seedAuth();
    window.location.hash = "#/stock/AAA";
    mockApi((_m, p) => (p === "/api/stock/AAA" ? { body: D } : p === "/api/watchlist" ? { body: { items: [], events: [], maxItems: 30, disclaimer: "" } } : undefined));
    render(<StockDetailPage />);
    const facts = await screen.findByTestId("stock-facts");
    expect(facts.textContent).toContain("Nguồn: FireAnt /fundamental, ngày 2026-12-03");
    expect(screen.getByTestId("stock-position").textContent).toContain("10,0%");
    expect(screen.getByTestId("stock-interpretation").textContent).toContain("Trong ngưỡng hồ sơ");
    expect(screen.getByTestId("stock-news").querySelector("a")!.getAttribute("href")).toBe("https://example.com/a");
    expect(DENY_ACTION.exec(document.body.textContent!.toLowerCase())).toBeNull();
  });
  it("Theo dõi → PUT /api/watchlist/AAA kèm ghi chú", async () => {
    seedAuth();
    window.location.hash = "#/stock/AAA";
    const calls = mockApi((m, p) =>
      p === "/api/stock/AAA" ? { body: D } : p === "/api/watchlist" ? { body: { items: [], events: [], maxItems: 30, disclaimer: "" } } : m === "PUT" ? { body: { symbol: "AAA", note: "x", alertPct: 5 } } : undefined,
    );
    render(<StockDetailPage />);
    await screen.findByTestId("stock-watch");
    fireEvent.change(screen.getByLabelText("Nhật ký luận điểm"), { target: { value: "lý do" } });
    fireEvent.click(screen.getByRole("button", { name: "Theo dõi" }));
    await waitFor(() => expect(calls.find((c) => c.method === "PUT")?.body).toEqual({ note: "lý do", alertPct: 5 }));
  });
  it("404 → thông báo không thuộc VN30", async () => {
    seedAuth();
    window.location.hash = "#/stock/ZZZ";
    mockApi(() => ({ status: 404, body: { error: "x" } }));
    render(<StockDetailPage />);
    expect((await screen.findByRole("alert")).textContent).toContain("không thuộc danh sách VN30");
  });
});
