// @vitest-environment jsdom
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import GoalPlanner from "./GoalPlanner";

function mockFetch(handler: (url: string, init?: RequestInit) => unknown) {
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    const data = handler(url, init);
    return { ok: true, status: 200, json: async () => data };
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

const SAMPLE_RESULT = {
  successProbability: 0.62,
  p10: 620_000_000,
  p50: 1_450_000_000,
  p90: 3_100_000_000,
  suggestedAllocations: [
    { assetClass: "securities", weight: 0.6 },
    { assetClass: "gold", weight: 0.4 },
  ],
  disclaimer:
    "Mô phỏng dựa trên dữ liệu lịch sử — kết quả tham khảo, không phải cam kết hay tư vấn đầu tư.",
  scenarios: 1000,
  avgMaxDrawdown: 0.18,
};

describe("GoalPlanner — form mục tiêu + Monte Carlo", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("render form với 2 dạng mục tiêu + nút chạy", () => {
    render(<GoalPlanner />);
    expect(screen.getByText("Goal Planner — Mô phỏng xác suất")).toBeTruthy();
    expect(screen.getByText("Dạng mục tiêu")).toBeTruthy();
    expect(screen.getByText("Chạy mô phỏng")).toBeTruthy();
  });

  it("submit gọi POST /api/goal-plan/run đúng shape (targetType amount)", async () => {
    const fetchFn = mockFetch(() => SAMPLE_RESULT);

    render(<GoalPlanner />);
    fireEvent.click(screen.getByText("Chạy mô phỏng"));

    await waitFor(() => {
      expect(fetchFn).toHaveBeenCalledWith(
        expect.stringContaining("/api/goal-plan/run"),
        expect.objectContaining({ method: "POST" }),
      );
    });

    // Shape body: { goal: { targetType, targetValue, ..., assetMap, candidateAssetClasses } }
    // Call[0] giờ là GET /api/gri/current (auto-fill) — tìm call POST goal-plan
    const init = fetchFn.mock.calls.find(([u]) =>
      String(u).includes("/api/goal-plan/run"),
    )![1] as RequestInit;
    const body = JSON.parse(String(init.body)) as {
      goal: Record<string, unknown>;
    };
    expect(body.goal.targetType).toBe("amount");
    expect(body.goal.targetValue).toBe(2_000_000_000);
    expect(body.goal.assetMap).toHaveProperty("securities");
    expect((body.goal.candidateAssetClasses as string[]).length).toBeGreaterThanOrEqual(2);
  });

  it("chuyển sang % return → targetValue dạng thập phân (0.1 = 10%/năm)", async () => {
    const fetchFn = mockFetch(() => SAMPLE_RESULT);

    render(<GoalPlanner />);
    fireEvent.change(screen.getByDisplayValue("Số tiền cuối kỳ (VND)"), {
      target: { value: "return" },
    });
    fireEvent.click(screen.getByText("Chạy mô phỏng"));

    await waitFor(() => {
      expect(fetchFn).toHaveBeenCalled();
    });

    // Call[0] giờ là GET /api/gri/current (auto-fill) — tìm call POST goal-plan
    const init = fetchFn.mock.calls.find(([u]) =>
      String(u).includes("/api/goal-plan/run"),
    )![1] as RequestInit;
    const body = JSON.parse(String(init.body)) as { goal: { targetType: string; targetValue: number } };
    expect(body.goal.targetType).toBe("return");
    expect(body.goal.targetValue).toBeCloseTo(0.1);
  });

  it("hiển thị successProbability + P10/P50/P90 + phân bổ đề xuất khi response về", async () => {
    mockFetch(() => SAMPLE_RESULT);

    render(<GoalPlanner />);
    fireEvent.click(screen.getByText("Chạy mô phỏng"));

    // Success probability 62% ≥ 50 → màu xanh (text-emerald-600)
    await waitFor(() => {
      expect(screen.getByText("62%")).toBeTruthy();
    });

    // P10/P50/P90 hiển thị
    expect(screen.getByText("Pessimistic (P10)")).toBeTruthy();
    expect(screen.getByText("Trung bình (P50)")).toBeTruthy();
    expect(screen.getByText("Optimistic (P90)")).toBeTruthy();
    expect(screen.getByText(/620\.0 tr VND/)).toBeTruthy();
    expect(screen.getByText(/1\.45 tỷ VND/)).toBeTruthy();
    expect(screen.getByText(/3\.10 tỷ VND/)).toBeTruthy();

    // Phân bổ đề xuất (label cũng xuất hiện ở form → getAllByText)
    expect(screen.getByText("Phân bổ đề xuất")).toBeTruthy();
    expect(screen.getAllByText("Cổ phiếu VN (VN-Index)").length).toBeGreaterThanOrEqual(1);

    // Số kịch bản
    expect(screen.getByText(/1000 kịch bản Monte Carlo/)).toBeTruthy();
  });

  it("disclaimer + nhãn 'KHÔNG phải dự đoán' hiển thị cùng kết quả (R13)", async () => {
    mockFetch(() => SAMPLE_RESULT);

    render(<GoalPlanner />);
    fireEvent.click(screen.getByText("Chạy mô phỏng"));

    await waitFor(() => {
      expect(screen.getByText(/KHÔNG phải dự đoán hay cam kết/)).toBeTruthy();
    });
    expect(screen.getByText(/Mô phỏng dựa trên dữ liệu lịch sử — kết quả tham khảo/)).toBeTruthy();
  });

  it("B3-N11: nhập GRI 80 → body gửi currentGri + hiển thị hệ số vol ×1.40 drift −1.6%/năm", async () => {
    const fetchFn = mockFetch(() => SAMPLE_RESULT);

    render(<GoalPlanner />);

    // Nhập GRI 80 vào ô optional
    const griInput = document.querySelector('input[placeholder="VD: 65"]') as HTMLInputElement;
    expect(griInput).toBeTruthy();
    fireEvent.change(griInput, { target: { value: "80" } });

    fireEvent.click(screen.getByText("Chạy mô phỏng"));

    await waitFor(() => {
      expect(fetchFn).toHaveBeenCalled();
    });

    // Body gửi currentGri 80
    // Call[0] giờ là GET /api/gri/current (auto-fill) — tìm call POST goal-plan
    const init = fetchFn.mock.calls.find(([u]) =>
      String(u).includes("/api/goal-plan/run"),
    )![1] as RequestInit;
    const body = JSON.parse(String(init.body)) as { goal: { currentGri?: number } };
    expect(body.goal.currentGri).toBe(80);

    // Kết quả hiển thị dòng hệ số áp dụng (AC2)
    expect(screen.getByText(/Điều chỉnh theo GRI: vol ×1\.40, drift -1\.6%\/năm/)).toBeTruthy();
  });

  it("B3-N11: để trống GRI → body không có currentGri, không hiển thị dòng hệ số", async () => {
    const fetchFn = mockFetch(() => SAMPLE_RESULT);

    render(<GoalPlanner />);
    fireEvent.click(screen.getByText("Chạy mô phỏng"));

    await waitFor(() => {
      expect(fetchFn).toHaveBeenCalled();
    });

    // Call[0] giờ là GET /api/gri/current (auto-fill) — tìm call POST goal-plan
    const init = fetchFn.mock.calls.find(([u]) =>
      String(u).includes("/api/goal-plan/run"),
    )![1] as RequestInit;
    const body = JSON.parse(String(init.body)) as { goal: { currentGri?: number } };
    expect(body.goal.currentGri).toBeUndefined();
    expect(screen.queryByText(/Điều chỉnh theo GRI/)).toBeNull();
  });

  it("B3-N12: mở form → tự điền GRI từ /api/gri/current + hiển thị 'GRI phiên {date}'", async () => {
    // Handler phân theo URL: gri/current trả snapshot, goal-plan/run trả kết quả
    const fn = vi.fn(async (url: string) => {
      if (url.includes("/api/gri/current")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            gri: 49.8,
            ts: "2026-11-01T06:30:00.000Z",
            source: "gri_daily.csv — engine 3-trụ MVP 43,75/31,25/25 (B2-N10), ngưỡng 26 (R16)",
            threshold: 26,
            date: "2026-10-28",
          }),
        };
      }
      return { ok: true, status: 200, json: async () => SAMPLE_RESULT };
    });
    vi.stubGlobal("fetch", fn);

    render(<GoalPlanner />);

    // Ô GRI được tự điền giá trị làm tròn 1 chữ số
    const griInput = (await waitFor(() => {
      const el = document.querySelector('input[placeholder="VD: 65"]') as HTMLInputElement;
      expect(el.value).toBe("49.8");
      return el;
    })) as HTMLInputElement;

    // Nhãn phiên hiển thị
    expect(screen.getByText(/GRI phiên 2026-10-28: 49\.8/)).toBeTruthy();

    // User vẫn sửa được — đổi thành 60 rồi chạy → body gửi 60
    fireEvent.change(griInput, { target: { value: "60" } });
    fireEvent.click(screen.getByText("Chạy mô phỏng"));

    await waitFor(() => {
      expect(
        fn.mock.calls.some(([u]) => String(u).includes("/api/goal-plan/run")),
      ).toBe(true);
    });
    const runCall = fn.mock.calls.find(([u]) => String(u).includes("/api/goal-plan/run"))!;
    const init = (runCall as unknown as [string, RequestInit])[1];
    const body = JSON.parse(String(init.body)) as { goal: { currentGri?: number } };
    expect(body.goal.currentGri).toBe(60);
  });

describe("GoalPlanner — Hành trình sống (B3-N40, N7 p2)", () => {
  const LS_FIXTURE = {
    currentAge: 28,
    current: { id: "early_career", label: "Mới đi làm", ageRange: [22, 30] },
    upcoming: [
      { id: "marriage", label: "Kết hôn", ageRange: [27, 30] },
      { id: "home", label: "Mua nhà", ageRange: [30, 35] },
    ],
    passed: [],
    goals: [
      { targetType: "emergency_fund", horizonYears: 1, note: "Quỹ khẩn cấp 3-6 tháng chi tiêu." },
      { targetType: "wedding_fund", horizonYears: 2, note: "Tích lũy chi phí cưới." },
    ],
    disclaimer: "Chỉ mục tiêu tài chính theo mốc sống — KHÔNG khuyến nghị sản phẩm đầu tư.",
    source: "Chuẩn văn hóa VN tham khảo — user tự chỉnh theo hoàn cảnh.",
  };

  function baseHandler(ls?: unknown) {
    return (url: string) => {
      if (url.includes("/api/gri/current")) return { gri: null, date: "" };
      if (url.includes("/api/life-stage")) return ls ?? null;
      if (url.includes("/api/goal")) return SAMPLE_RESULT;
      return {};
    };
  }

  it("AC2: render current/upcoming/passed + goals + source/disclaimer từ response", async () => {
    mockFetch(baseHandler(LS_FIXTURE));
    render(<GoalPlanner userId="00000000-0000-0000-0000-000000000001" />);
    fireEvent.change(screen.getByTestId("ls-age-input"), { target: { value: "28" } });
    fireEvent.click(screen.getByTestId("ls-fetch-btn"));
    await waitFor(() => {
      expect(screen.getByTestId("ls-result")).toBeTruthy();
    });
    expect(screen.getByTestId("ls-current").textContent).toMatch(/Mới đi làm/);
    expect(screen.getByTestId("ls-upcoming").textContent).toMatch(/Kết hôn/);
    expect(screen.getByText("Quỹ khẩn cấp 3-6 tháng chi tiêu.")).toBeTruthy();
    // source + disclaimer từ response (KHÔNG hardcode UI)
    expect(screen.getByTestId("ls-disclaimer").textContent).toContain(
      "KHÔNG khuyến nghị sản phẩm đầu tư",
    );
    // gọi đúng endpoint với age + userId
    const fn = (globalThis.fetch as unknown as ReturnType<typeof vi.fn>);
    const call = fn.mock.calls.find((c) => String(c[0]).includes("/api/life-stage"));
    expect(String(call?.[0])).toContain("age=28");
    expect(String(call?.[0])).toContain("userId=00000000-0000-0000-0000-000000000001");
  });

  it("AC3: nút 'Dùng mục tiêu này' điền form — horizon slider + note hiển thị", async () => {
    mockFetch(baseHandler(LS_FIXTURE));
    render(<GoalPlanner userId="00000000-0000-0000-0000-000000000001" />);
    fireEvent.change(screen.getByTestId("ls-age-input"), { target: { value: "28" } });
    fireEvent.click(screen.getByTestId("ls-fetch-btn"));
    await waitFor(() => {
      expect(screen.getByTestId("ls-result")).toBeTruthy();
    });
    // slider mặc định 5 năm
    expect(screen.getByText(/Thời hạn đầu tư: 5 năm/)).toBeTruthy();
    fireEvent.click(screen.getByTestId("ls-use-goal-1")); // wedding_fund horizon 2
    expect(screen.getByText(/Thời hạn đầu tư: 2 năm/)).toBeTruthy();
    expect(screen.getByTestId("ls-applied-note").textContent).toMatch(/Tích lũy chi phí cưới/);
    expect(screen.getByTestId("ls-applied-note").textContent).toMatch(/2 năm/);
  });

  it("deny-list: toàn bộ UI Hành trình sống KHÔNG nêu sản phẩm đầu tư", async () => {
    mockFetch(baseHandler(LS_FIXTURE));
    render(<GoalPlanner userId="00000000-0000-0000-0000-000000000001" />);
    fireEvent.change(screen.getByTestId("ls-age-input"), { target: { value: "28" } });
    fireEvent.click(screen.getByTestId("ls-fetch-btn"));
    await waitFor(() => {
      expect(screen.getByTestId("ls-result")).toBeTruthy();
    });
    const section = screen.getByTestId("life-stage").textContent!.toLowerCase();
    for (const word of ["cổ phiếu", "quỹ mở", "bảo hiểm", "crypto", "bitcoin", "mua usdt"]) {
      expect(section).not.toContain(word);
    }
  });

  it("age sai (999) → lỗi inline từ API, không crash", async () => {
    mockFetch((url) => {
      if (url.includes("/api/gri/current")) return { gri: null, date: "" };
      if (url.includes("/api/life-stage"))
        throw new Error("age bắt buộc (số nguyên 0-120)");
      return {};
    });
    render(<GoalPlanner userId="00000000-0000-0000-0000-000000000001" />);
    // input age=999 bị chặn client-side trước khi gọi (validate 0-120)
    fireEvent.change(screen.getByTestId("ls-age-input"), { target: { value: "999" } });
    fireEvent.click(screen.getByTestId("ls-fetch-btn"));
    expect(screen.getByTestId("ls-error").textContent).toContain("Tuổi phải là số nguyên 0-120");
  });
});

});
