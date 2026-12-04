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
    // si-ui-4: mức tác động KHÔNG dùng đỏ/xanh lá — số âm = token caution,
    // số dương/nhẹ = màu trung tính. Dấu (−) trong số là thông tin chính.
    const market = screen.getByTestId("stress-impact-market");
    expect(market.className).toContain("text-caution");
    expect(market.textContent).toContain("-12.1%");
    const macro = screen.getByTestId("stress-impact-macro");
    expect(macro.className).toContain("text-ink");
    expect(macro.className).not.toMatch(/emerald|rose|red/);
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

// ── B3-N28 fix P0 B3-N26 (ghép kèm): 401 → không crash + về login ──

describe("XrayPage — 401 fix P0 B3-N26 (ghép B3-N28)", () => {
  it("401 → http() clearAuth + XrayPage renders 'Lỗi' không crash; token đã xoá", async () => {
    seedAuth();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return {
          ok: false,
          status: 401,
          json: async () => ({ error: "Chưa xác thực — cần Bearer token" }),
        } as unknown as Response;
      }),
    );
    render(<XrayPage />);

    // http() 401 → clearAuth (token xoá) + throw → XrayPage catch → "Lỗi:" render
    await waitFor(() =>
      expect(screen.getByText(/Lỗi:/)).toBeTruthy(),
    );
    // Token đã bị clearAuth xoá → ErrorBoundary/guard "về login" ở lần render kế
    expect(localStorage.getItem("si_token")).toBeNull();
    // Không crash — trang vẫn render cấu trúc (h1 tồn tại)
    expect(screen.getByText(/Rủi ro của TÔI/)).toBeTruthy();
  });
});

// ── B3-N28 — ErrorBoundary cấp App (test riêng) ──
import ErrorBoundary from "./ErrorBoundary";

function Boom(): null {
  throw new Error("boom-test-crash");
}

describe("ErrorBoundary — P0 fix B3-N26 (ghép B3-N28)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    cleanup();
    localStorage.clear();
  });

  it("crash component → fallback 'Đã xảy ra lỗi' render, KHÔNG unmount toàn app", () => {
    vi.spyOn(console, "error").mockImplementation(() => {}); // Ẩn lỗi log test
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );
    expect(screen.getByText(/Đã xảy ra lỗi hiển thị/)).toBeTruthy();
    expect(screen.getByText(/Tải lại trang/)).toBeTruthy();
    vi.restoreAllMocks();
  });
});

describe("XrayPage — fix P0 401 (B3-N28)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    cleanup();
    localStorage.clear();
  });

  function seedAuth(): void {
    localStorage.setItem("si_token", "expired-token");
    localStorage.setItem(
      "si_user",
      JSON.stringify({ userId: "00000000-0000-0000-0000-000000000001", username: "user401" }),
    );
  }

  it("401 → http() clearAuth + hiển thị lỗi KHÔNG crash (chữ từ response)", async () => {
    void 0;
    seedAuth();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 401,
        json: async () => ({ error: "Chưa xác thực — token hết hạn (401 cố ý test)" }),
      }) as unknown as Response),
    );
    render(<XrayPage />);
    // http() throw Error("...401 cố ý test...") → XrayPage catch → setError (không crash)
    await waitFor(() => expect(screen.getByText(/401 cố ý test/)).toBeTruthy());
    // Token đã bị clearAuth xoá → App guard sẽ quay về login ở render kế
    expect(localStorage.getItem("si_token")).toBeNull();
    // Không có bảng/warnings (chưa có data)
    expect(screen.queryByTestId("xray-table")).toBeNull();
  });
});

// ── si-correctness-sweep: trang phải gửi userId (route /api/risk-xray bắt buộc → trước đây 400 trên UI thật) ──
describe("XrayPage — gửi userId + nhãn vốn đã bỏ vào", () => {
  it("GET /api/risk-xray kèm ?userId= của người đăng nhập (và stress-test cũng vậy)", async () => {
    seedAuth();
    const fn = mockFetch((url) => (url.includes("/api/risk-xray") ? REPORT : {}));
    render(<XrayPage />);
    await screen.findByTestId("xray-table");
    const urls = fn.mock.calls.map((c) => String(c[0]));
    const xr = urls.find((u) => u.includes("/api/risk-xray"))!;
    expect(new URL(xr, "http://localhost").searchParams.get("userId")).toBe("00000000-0000-0000-0000-000000000001");
    const st = urls.find((u) => u.includes("/api/stress-test"))!;
    expect(new URL(st, "http://localhost").searchParams.get("userId")).toBe("00000000-0000-0000-0000-000000000001");
  });

  it("hiện nhãn 'vốn đã bỏ vào … chưa theo giá thị trường' từ response + cảnh báo tiền tệ ngoài danh sách", async () => {
    seedAuth();
    mockFetch((url) =>
      url.includes("/api/risk-xray")
        ? {
            ...REPORT,
            valuationBasisLabel: "Theo vốn đã bỏ vào (giá vốn ròng = tiền đã đưa vào trừ tiền đã rút ra), chưa theo giá thị trường.",
            warnings: [{ itemId: 3, itemName: "Khoản lạ", storedCurrency: "Khác", usedCurrency: "USD", reason: "x" }],
          }
        : {},
    );
    render(<XrayPage />);
    const basis = await screen.findByTestId("xray-basis");
    expect(basis.textContent).toContain("vốn đã bỏ vào");
    expect(basis.textContent).toContain("chưa theo giá thị trường");
    expect((await screen.findByTestId("xray-currency-warnings")).textContent).toContain("Khoản lạ");
  });

  it("stress section cũng ghi nhãn vốn đã bỏ vào khi response có", async () => {
    seedAuth();
    mockFetch((url) =>
      url.includes("/api/stress-test")
        ? {
            scenarios: [{ pillar: "market", currentScore: 30, stressedScore: 70, portfolioImpact: -0.1, empirical: true, message: "m" }],
            pillarScores: { market: 30, macro: 10, sentiment: 0 },
            disclaimer: "d",
            valuationBasisLabel: "Theo vốn đã bỏ vào (giá vốn ròng), chưa theo giá thị trường.",
          }
        : url.includes("/api/risk-xray")
          ? REPORT
          : {},
    );
    render(<XrayPage />);
    expect((await screen.findByTestId("stress-basis")).textContent).toContain("vốn đã bỏ vào");
  });
});
