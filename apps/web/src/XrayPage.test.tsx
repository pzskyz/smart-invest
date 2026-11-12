// @vitest-environment jsdom
// Test XrayPage (B3-N26 — G2 phần 2): score badge + byFactor + warnings từ
// response + disclaimer render TỪ response + rỗng graceful.
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import XrayPage from "./XrayPage";

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
  localStorage.clear();
});

// Seed auth localStorage (getAuthHeaders cần si_token — guard B2-N16)
function seedAuth(): void {
  localStorage.setItem("si_token", "test-token");
  localStorage.setItem(
    "si_user",
    JSON.stringify({ userId: "00000000-0000-0000-0000-000000000001", username: "xrayuser" }),
  );
}

function mockFetch(handler: (url: string) => unknown) {
  const fn = vi.fn(async (url: string | URL | Request) => {
    const data = handler(String(url));
    return { ok: true, status: 200, json: async () => data } as unknown as Response;
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

const REPORT = {
  totalAmount: 100_000_000,
  byFactor: [
    { factor: "market", exposure: 0.36, amountEquivalent: 36_000_000 },
    { factor: "credit", exposure: 0.39, amountEquivalent: 39_000_000 },
    { factor: "macro", exposure: 0.16, amountEquivalent: 16_000_000 },
    { factor: "sentiment", exposure: 0.09, amountEquivalent: 9_000_000 },
  ],
  overlapWarnings: [
    { factor: "market", exposure: 0.36, message: "~36% danh mục cùng nhạy trụ market (giá trị tương đương 36000000)" },
  ],
  diversificationScore: 72,
  disclaimer: "Phân tích tham khảo — KHÔNG phải khuyến nghị mua/bán đầu tư. (chữ cố ý khác hardcode)",
};

describe("XrayPage — Rủi ro của TÔI (B3-N26)", () => {
  it("score 72 → badge emerald 'Phân tán tốt' + bảng byFactor exposure % + giá trị tương đương", async () => {
    seedAuth();
    mockFetch((url) => (url.includes("/api/risk-xray") ? REPORT : {}));
    render(<XrayPage />);
    await waitFor(() => expect(screen.getByText("72")).toBeTruthy());
    expect(screen.getByText("Phân tán tốt")).toBeTruthy();
    expect(screen.getByTestId("xray-table")).toBeTruthy();
    expect(screen.getByText("Thị trường")).toBeTruthy();
    expect(screen.getByText("36.0%")).toBeTruthy();
    expect(screen.getByText("39.0%")).toBeTruthy();
  });

  it("score <40 → badge rose 'Tập trung cao'", async () => {
    seedAuth();
    mockFetch((url) =>
      url.includes("/api/risk-xray")
        ? { ...REPORT, diversificationScore: 35 }
        : {},
    );
    render(<XrayPage />);
    await waitFor(() => expect(screen.getByText("35")).toBeTruthy());
    expect(screen.getByText("Tập trung cao")).toBeTruthy();
  });

  it("overlapWarnings render message TỪ response + disclaimer từ response (không hardcode)", async () => {
    seedAuth();
    mockFetch((url) => (url.includes("/api/risk-xray") ? REPORT : {}));
    render(<XrayPage />);
    await waitFor(() => expect(screen.getByTestId("xray-warning")).toBeTruthy());
    expect(screen.getByText(/~36% danh mục cùng nhạy trụ market/)).toBeTruthy();
    // Disclaimer render TỪ response — chữ cố ý khác hardcode để khẳng định
    expect(screen.getByTestId("xray-disclaimer").textContent).toContain("chữ cố ý khác hardcode");
  });

  it("totalAmount 0 → 'Chưa có tài sản để phân tích' graceful (không bảng, không warnings)", async () => {
    seedAuth();
    mockFetch((url) =>
      url.includes("/api/risk-xray")
        ? { totalAmount: 0, byFactor: [], overlapWarnings: [], diversificationScore: 0, disclaimer: "x" }
        : {},
    );
    render(<XrayPage />);
    await waitFor(() => expect(screen.getByTestId("xray-empty")).toBeTruthy());
    expect(screen.getByText(/Chưa có tài sản để phân tích/)).toBeTruthy();
    expect(screen.queryByTestId("xray-table")).toBeNull();
    expect(screen.queryByTestId("xray-warning")).toBeNull();
  });
});
