// @vitest-environment jsdom
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ModelLab from "./ModelLab";

type RouteHandler = (url: string, init?: RequestInit) => unknown;

function mockFetch(handler: RouteHandler) {
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    const data = handler(url, init);
    return { ok: true, status: 200, json: async () => data };
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

const SAMPLE_RESULT = {
  models: [
    {
      label: "Mô hình của tôi",
      cagr: 0.12,
      volatility: 0.18,
      maxDrawdown: 0.15,
      sharpe: 0.65,
      initialCapital: 1000000,
      rebalanceEvents: 12,
      equityCurve: [
        { date: "2020-01-02", value: 1000000 },
        { date: "2025-10-29", value: 1800000 },
      ],
      benchmarkEquity: [
        { date: "2020-01-02", value: 1000000 },
        { date: "2025-10-29", value: 1600000 },
      ],
      period: { startDate: "2020-01-02", endDate: "2025-10-29" },
    },
    {
      label: "100% Cổ phiếu VN",
      cagr: 0.1,
      volatility: 0.2,
      maxDrawdown: 0.25,
      sharpe: 0.5,
      initialCapital: 1000000,
      rebalanceEvents: 12,
      equityCurve: [
        { date: "2020-01-02", value: 1000000 },
        { date: "2025-10-29", value: 1600000 },
      ],
      benchmarkEquity: [
        { date: "2020-01-02", value: 1000000 },
        { date: "2025-10-29", value: 1600000 },
      ],
      period: { startDate: "2020-01-02", endDate: "2025-10-29" },
    },
  ],
  disclaimer: "Kết quả backtest dựa trên dữ liệu lịch sử — tham khảo, không phải cam kết hay tư vấn đầu tư.",
  benchmarkTicker: "VNINDEX",
  events: [
    {
      date: "2020-03-09",
      event: "Black Monday I — chứng khoán toàn cầu sập",
      category: "market_crash",
      impactHint: "Dầu sập 30%+ cộng COVID → VN-Index rơi tự do cùng thế giới",
    },
    {
      date: "2020-03-16",
      event: "Fed cắt lãi suất về 0%-0.25% + QE 700 tỷ USD",
      category: "monetary",
      impactHint: "Fed hạ gấp 100bp → kích thích khổng lồ — thị trường nổi sau sụp",
    },
  ],
};

describe("ModelLab — form + kết quả backtest", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("hiển thị form phân bổ với asset options + nút chạy", () => {
    render(<ModelLab />);
    expect(screen.getByText("Model Lab — Backtest")).toBeTruthy();
    // Dùng getAllByText vì "Vàng (GC=F)" có thể xuất hiện nhiều nếu checkbox
    expect(screen.getAllByText("Vàng (GC=F)").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Chạy backtest")).toBeTruthy();
  });

  it("chọn asset + bấm chạy → hiện bảng so sánh + disclaimer", async () => {
    const fetchFn = mockFetch(() => SAMPLE_RESULT);

    render(<ModelLab />);

    // Bấm chạy backtest
    fireEvent.click(screen.getByText("Chạy backtest"));

    // Chờ kết quả
    await waitFor(() => {
      expect(screen.getByText("So sánh mô hình")).toBeTruthy();
    });

    // Kiểm bảng có 2 mô hình
    expect(screen.getAllByText("Mô hình của tôi").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("100% Cổ phiếu VN").length).toBeGreaterThanOrEqual(1);

    // Kiểm disclaimer hiển thị
    expect(screen.getByText(/Kết quả backtest dựa trên dữ liệu lịch sử/)).toBeTruthy();

    // Kiểm fetch được gọi đúng endpoint
    expect(fetchFn).toHaveBeenCalledWith(
      expect.stringContaining("/api/backtest/run"),
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("hiển thị lỗi khi API trả về lỗi", async () => {
    mockFetch(() => {
      throw new Error("Không có dữ liệu");
    });

    render(<ModelLab />);

    fireEvent.click(screen.getByText("Chạy backtest"));

    await waitFor(() => {
      expect(screen.getByText(/Lỗi/)).toBeTruthy();
    });
  });

  it("thay đổi trọng số slider → cập nhật hiển thị %", () => {
    render(<ModelLab />);

    // Tìm tất cả slider (range inputs)
    const sliders = document.querySelectorAll('input[type="range"]');
    expect(sliders.length).toBeGreaterThanOrEqual(1);

    // Thay đổi slider đầu tiên (securities)
    fireEvent.change(sliders[0], { target: { value: "80" } });

    // Kiểm hiển thị % thay đổi (tìm phần tử tabular-nums gần slider)
    const pctSpans = document.querySelectorAll(".tabular-nums");
    expect(pctSpans.length).toBeGreaterThanOrEqual(1);
    const firstPct = pctSpans[0].textContent || "";
    expect(firstPct).toMatch(/\d+%/);
  });

  it("hiển thị bảng sự kiện trong kỳ khi response có events (B3-N09b AC1)", async () => {
    mockFetch(() => SAMPLE_RESULT);

    render(<ModelLab />);
    fireEvent.click(screen.getByText("Chạy backtest"));

    await waitFor(() => {
      expect(screen.getByText(/Sự kiện kinh tế-địa chính trị trong kỳ \(2\)/)).toBeTruthy();
    });

    // Sự kiện hiển thị đủ ngày + tên + category
    expect(screen.getByText("2020-03-09")).toBeTruthy();
    expect(screen.getByText("Black Monday I — chứng khoán toàn cầu sập")).toBeTruthy();
    expect(screen.getByText("market_crash")).toBeTruthy();
    expect(screen.getByText("monetary")).toBeTruthy();

    // Tooltip impact_hint qua title attribute
    const row = screen.getByText("Black Monday I — chứng khoán toàn cầu sập").closest("li");
    expect(row?.getAttribute("title")).toContain("VN-Index rơi tự do");

    // Nguồn events hiển thị (AC3)
    expect(screen.getByText(/Nguồn: research\/data\/events_geopolitical\.csv/)).toBeTruthy();
  });

  it("kỳ không có sự kiện → thông báo rỗng, không lỗi (B3-N09b AC2)", async () => {
    mockFetch(() => ({
      ...SAMPLE_RESULT,
      events: [],
    }));

    render(<ModelLab />);
    fireEvent.click(screen.getByText("Chạy backtest"));

    await waitFor(() => {
      expect(screen.getByText("Kỳ này không có sự kiện nào trong dataset.")).toBeTruthy();
    });
    // Vẫn hiển thị kết quả + disclaimer bình thường
    expect(screen.getAllByText("Mô hình của tôi").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Kết quả backtest dựa trên dữ liệu lịch sử/)).toBeTruthy();
  });
});
