// @vitest-environment jsdom
// K4 — trang #/watchlist: danh sách A→Z từ API, sự kiện có link nguồn, bỏ theo dõi gọi DELETE, rỗng → hướng dẫn.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { WatchlistResponse } from "@smart-invest/shared";
import WatchlistPage from "./WatchlistPage";
import { DENY_ACTION, mockApi, seedAuth } from "./investor.testutil";

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
  localStorage.clear();
});

const RESP: WatchlistResponse = {
  items: [
    { symbol: "AAA", sector: "Ngân hàng", note: "lý do của tôi", alertPct: 5, lastPrice: 20000, lastDate: "2026-12-03", change1d: -0.061, createdAt: "x", updatedAt: "x" },
    { symbol: "BBB", sector: null, note: null, alertPct: 3, lastPrice: null, lastDate: null, change1d: null, createdAt: "x", updatedAt: "x" },
  ],
  events: [{ id: "e1", symbol: "AAA", kind: "tin", date: "2026-12-03", text: "nguồn: AAA có tin", link: "https://example.com/a" }],
  maxItems: 30,
  disclaimer: "Sự kiện chỉ là dữ kiện có nguồn — không phải tín hiệu.",
};

describe("WatchlistPage", () => {
  it("render danh sách + sự kiện + ghi chú; không chữ hành động", async () => {
    seedAuth();
    mockApi((_m, p) => (p === "/api/watchlist" ? { body: RESP } : undefined));
    render(<WatchlistPage />);
    expect((await screen.findByTestId("watch-AAA")).textContent).toContain("−6,1%");
    expect(screen.getByTestId("watch-AAA").textContent).toContain("lý do của tôi");
    expect(screen.getByTestId("watch-events").querySelector("a")!.getAttribute("href")).toBe("https://example.com/a");
    expect(screen.getByTestId("watch-BBB").textContent).toContain("—");
    expect(DENY_ACTION.exec(document.body.textContent!.toLowerCase())).toBeNull();
  });
  it("bỏ theo dõi → DELETE /api/watchlist/AAA", async () => {
    seedAuth();
    const calls = mockApi((m, p) => (p === "/api/watchlist" ? { body: RESP } : m === "DELETE" ? { status: 204, body: undefined } : undefined));
    render(<WatchlistPage />);
    await screen.findByTestId("watch-AAA");
    fireEvent.click(screen.getAllByText("Bỏ theo dõi")[0]!);
    await waitFor(() => expect(calls.some((c) => c.method === "DELETE" && c.path === "/api/watchlist/AAA")).toBe(true));
  });
  it("rỗng → hướng dẫn mở Lọc mã", async () => {
    seedAuth();
    mockApi((_m, p) => (p === "/api/watchlist" ? { body: { ...RESP, items: [], events: [] } } : undefined));
    render(<WatchlistPage />);
    expect((await screen.findByTestId("watch-empty")).querySelector("a")!.getAttribute("href")).toBe("#/stock-screen");
  });
});
