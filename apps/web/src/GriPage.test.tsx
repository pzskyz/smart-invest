// @vitest-environment jsdom
// B3-N13 — test trang GRI drill-down: điểm + band màu, sparkline 1/nhiều điểm,
// history rỗng graceful, nhãn beta bắt buộc.
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import GriPage from "./GriPage";

// Dọn DOM giữa mọi test — vitest globals off nên testing-library không tự cleanup.
afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});

function mockFetch(handler: (url: string) => unknown) {
  const fn = vi.fn(async (url: string | URL | Request) => {
    const data = handler(String(url));
    return { ok: true, status: 200, json: async () => data } as unknown as Response;
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

const CURRENT = { gri: 49.82, ts: "2026-11-02T00:30:00Z", threshold: 26, date: "2026-10-28", source: "gri_daily.csv — engine 3-trụ MVP 43,75/31,25/25 (B2-N10), ngưỡng 26 (R16)" };

function mockBoth(current: unknown, history: unknown) {
  return mockFetch((url) => {
    if (url.includes("/api/gri/current")) return current;
    if (url.includes("/api/gri/history")) return history;
    return {};
  });
}

describe("GriPage — GRI drill-down (B3-N13)", () => {
  it("render điểm 49.8 + band AMBER (26–51) + ngày chấm + 3 trụ trọng số", async () => {
    mockBoth(CURRENT, { rows: [{ date: "2026-10-28", gri: 49.82, source: "gri_daily.csv" }], contract: "26" });
    render(<GriPage />);

    await waitFor(() => expect(screen.getByText("49.8")).toBeTruthy());
    expect(screen.getByText(/AMBER trung bình \(26–51\)/)).toBeTruthy();
    expect(screen.getByText(/Ngày chấm: 2026-10-28/)).toBeTruthy();
    // 3 trụ với trọng số MVP 43,75/31,25/25
    expect(screen.getByText(/Market \(thị trường\)/)).toBeTruthy();
    expect(screen.getByText("43.75%")).toBeTruthy();
    expect(screen.getByText(/Macro \(vĩ mô\)/)).toBeTruthy();
    expect(screen.getByText("31.25%")).toBeTruthy();
    expect(screen.getByText("25%")).toBeTruthy();
    expect(screen.getByText(/Trụ còn lại \(Tâm lý \+ Địa chính trị\) = 0 MVP/)).toBeTruthy();
  });

  it("band màu đổi theo ngưỡng: 76+ → RED, 12 → LOW", async () => {
    mockBoth({ ...CURRENT, gri: 76 }, { rows: [{ date: "2026-10-28", gri: 76, source: "s" }] });
    const { unmount } = render(<GriPage />);
    await waitFor(() => expect(screen.getByText("76.0")).toBeTruthy());
    expect(screen.getByText(/RED rủi ro cao \(≥76\)/)).toBeTruthy();
    unmount();

    mockBoth({ ...CURRENT, gri: 12 }, { rows: [{ date: "2026-10-28", gri: 12, source: "s" }] });
    render(<GriPage />);
    await waitFor(() => expect(screen.getByText("12.0")).toBeTruthy());
    expect(screen.getByText(/LOW \(dưới 26\)/)).toBeTruthy();
  });

  it("sparkline: 1 điểm → svg có circle không polyline; nhiều điểm → polyline", async () => {
    // 1 điểm
    mockBoth(CURRENT, { rows: [{ date: "2026-10-28", gri: 49.82, source: "s" }] });
    const { unmount } = render(<GriPage />);
    const svg1 = await waitFor(() => screen.getByTestId("gri-sparkline"));
    expect(svg1.querySelectorAll("circle").length).toBe(1);
    expect(svg1.querySelector("polyline")).toBeNull();
    unmount();

    // 3 điểm → polyline + 3 circle
    mockBoth(CURRENT, {
      rows: [
        { date: "2026-10-26", gri: 30, source: "s" },
        { date: "2026-10-27", gri: 55, source: "s" },
        { date: "2026-10-28", gri: 49.82, source: "s" },
      ],
    });
    render(<GriPage />);
    const svg3 = await waitFor(() => screen.getByTestId("gri-sparkline"));
    expect(svg3.querySelector("polyline")).not.toBeNull();
    expect(svg3.querySelectorAll("circle").length).toBe(3);
  });

  it("history rỗng → thông báo không lỗi; nhãn beta + nguồn hiển thị", async () => {
    mockBoth(CURRENT, { rows: [] });
    render(<GriPage />);

    await waitFor(() => expect(screen.getByTestId("history-empty")).toBeTruthy());
    expect(screen.getByText(/Chưa có lịch sử/)).toBeTruthy();
    // Nhãn beta bắt buộc + nguồn + ngưỡng R16 (plan v0.6 — CPI Macro)
    expect(screen.getByText(/beta — đã backtest \(f1=\.75, plan v0\.6 — CPI Macro\), mô hình tham khảo, không phải tư vấn đầu tư/)).toBeTruthy();
    expect(screen.getByText(/Nguồn: gri_daily\.csv — engine 3-trụ MVP/)).toBeTruthy();
    expect(screen.getByText(/Ngưỡng R16: 26\/51\/76/)).toBeTruthy();
    // Không crash khi điểm vẫn có
    await waitFor(() => expect(screen.getByText("49.8")).toBeTruthy());
  });
});
