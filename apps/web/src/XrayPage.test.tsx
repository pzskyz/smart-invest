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

// ── B3-N28 — G3 phần 2: Stress test trong trang X-Ray ──

const STRESS_RESPONSE = {
  scenarios: [
    {
      pillar: "market",
      currentScore: 32.4,
      stressedScore: 70,
      portfolioImpact: -0.121, // ≤ −10% → rose
      empirical: true,
      message: "Trụ market lên 70 → danh mục dự kiến −12.1%. [sensitivity empirical]",
    },
    {
      pillar: "macro",
      currentScore: 18.2,
      stressedScore: 70,
      portfolioImpact: -0.031, // > −5% → slate
      empirical: false,
      message: "Trụ macro lên 70 → danh mục dự kiến −3.1%. [conservative]",
    },
  ],
  pillarScores: { market: 32.4, macro: 18.2, sentiment: 0 },
  disclaimer: "Mô phỏng dựa trên dữ liệu lịch sử — tham khảo, KHÔNG phải tư vấn mua/bán đầu tư. (số cố ý khác hardcode)",
};

function mockBoth(xray: unknown, stress: unknown) {
  return vi.fn(async (url: string | URL | Request) => {
    const u = String(url);
    const data = u.includes("/api/stress-test")
      ? stress
      : u.includes("/api/risk-xray")
        ? xray
        : {};
    return { ok: true, status: 200, json: async () => data } as unknown as Response;
  }) as unknown as typeof fetch;
}

describe("XrayPage — Stress test section (B3-N28)", () => {
  it("AC1+AC2: render scenarios từ response — màu impact theo mức (rose ≤−10%, slate >−5%)", async () => {
    vi.stubGlobal("fetch", mockBoth(REPORT, STRESS_RESPONSE));
    seedAuth();
    render(<XrayPage />);

    await waitFor(() => expect(screen.getByTestId("stress-section")).toBeTruthy());
    // Bảng + dòng scenarios
    expect(screen.getByTestId("stress-table")).toBeTruthy();
    expect(screen.getByText(/32\.4 → 70/)).toBeTruthy();
    // Màu: market −12.1% → rose; macro −3.1% → slate
    const rose = screen.getByTestId("stress-impact-market");
    expect(rose.className).toContain("text-rose-300");
    expect(rose.textContent).toContain("-12.1%");
    const slate = screen.getByTestId("stress-impact-macro");
    expect(slate.className).toContain("text-slate-300");
  });

  it("AC3: disclaimer render TỪ response stress (không hardcode)", async () => {
    vi.stubGlobal("fetch", mockBoth(REPORT, STRESS_RESPONSE));
    seedAuth();
    render(<XrayPage />);
    await waitFor(() => expect(screen.getByTestId("stress-disclaimer")).toBeTruthy());
    expect(screen.getByTestId("stress-disclaimer").textContent).toContain(
      STRESS_RESPONSE.disclaimer,
    );
  });

  it("AC4: stress API lỗi (CSV thiếu) → section ẩn, trang X-Ray vẫn render bình thường", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL | Request) => {
        if (String(url).includes("/api/stress-test")) {
          return {
            ok: false,
            status: 500,
            json: async () => ({ error: "gri_daily thiếu" }),
          } as unknown as Response;
        }
        return { ok: true, status: 200, json: async () => REPORT } as unknown as Response;
      }),
    );
    seedAuth();
    render(<XrayPage />);

    // X-Ray vẫn render
    await waitFor(() => expect(screen.getByTestId("xray-table")).toBeTruthy());
    // Section stress ẩn (không render)
    expect(screen.queryByTestId("stress-section")).toBeNull();
    // Không crash
    expect(screen.getByText("72")).toBeTruthy();
  });
});
