// @vitest-environment jsdom
// Test K3 — trang #/stock-screen: render từ response, thứ tự = API (không xếp hạng), lọc theo nhãn chỉ ẩn/hiện,
// lý do mở khi bấm mã, câu tóm tắt có link #/channels, 404 → CTA, 503 → lỗi, deny-list hành động.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { StockScreenResponse } from "@smart-invest/shared";
import StockScreenPage from "./StockScreenPage";
import { DENY_ACTION, mockApi, seedAuth } from "./investor.testutil";

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
  localStorage.clear();
});

const M = { sessions: 756, from: "2023-11-20", to: "2026-12-03", worstYear: -0.2, liquidityVnd: 1.2e11 };
const item = (symbol: string, label: StockScreenResponse["items"][number]["label"], over: Partial<StockScreenResponse["items"][number]> = {}): StockScreenResponse["items"][number] => ({
  symbol,
  sector: "Ngân hàng",
  exchange: "HOSE",
  label,
  labelText: { trong_nguong: "Trong ngưỡng hồ sơ", vuot_nguong: "Vượt ngưỡng hồ sơ", chua_du_du_lieu: "Chưa đủ dữ liệu", loai_theo_rang_buoc: "Loại theo lựa chọn của bạn" }[label],
  checks: [
    { id: "sut_giam", pass: true, text: `Sụt giảm sâu nhất 2023–2026: −26,3% ≤ ngưỡng 35% của bậc Tăng trưởng (${symbol})` },
    { id: "beta", pass: label === "trong_nguong", text: "Beta so với VN30 0,86 ≤ mức 1,2 của bậc Tăng trưởng" },
  ],
  notes: [],
  inMyPortfolio: false,
  measure: { ...M, volAnn: 0.25, maxDrawdown: 0.263, beta: 0.86 },
  ...over,
});
const RESP: StockScreenResponse = {
  profile: { band: { id: "tang_truong", label: "Tăng trưởng" }, volTolerance: 0.3, constraints: [] },
  thresholds: { drawdownLimit: 0.35, volLimit: 0.3, betaLimit: 1.2, liquidityMinVnd: 2e10, shortHorizon: false },
  data: { listSource: "ssi-iboard", fetchedAt: "2026-12-03T14:00:00Z", lastDate: "2026-12-03", stale: false, universeSize: 3 },
  items: [
    item("AAA", "trong_nguong", { inMyPortfolio: true, notes: ["Ngành Ngân hàng đã chiếm 100% phần cổ phiếu bạn đang có (lưu ý mức tập trung, không đổi nhãn)."] }),
    item("BBB", "vuot_nguong", { sector: "Bất động sản", measure: { ...M, volAnn: 0.42, maxDrawdown: 0.623, beta: 1.25 } }),
    item("CCC", "chua_du_du_lieu", { checks: [], measure: { ...M, sessions: 120, volAnn: null, maxDrawdown: null, beta: null, worstYear: null } }),
  ],
  counts: { trong_nguong: 1, vuot_nguong: 1, chua_du_du_lieu: 1, loai_theo_rang_buoc: 0 },
  mySectorShares: [{ sector: "Ngân hàng", share: 1 }],
  summaryNote: null,
  guide: "Khẩu vị Tăng trưởng: so từng mã với ngưỡng sụt giảm 35%, beta và thanh khoản của bậc.",
  defaultView: "table",
  disclaimer: "Bộ lọc so đặc tính QUÁ KHỨ của từng mã với ngưỡng hồ sơ của bạn — không xếp hạng, không phải tư vấn đầu tư, không dự báo giá. Kết quả quá khứ không đảm bảo tương lai.",
};
const serve = (r: { body?: unknown; status?: number }) => mockApi((_m, p) => (p === "/api/stock-screen" ? r : undefined));
const rows = () => [...document.querySelectorAll("[data-testid^='screen-row-']")].map((e) => e.getAttribute("data-testid")!.replace("screen-row-", ""));

describe("StockScreenPage", () => {
  it("bảng theo đúng thứ tự API, nhãn chữ, ngưỡng hồ sơ, ngành đang có, không chữ hành động", async () => {
    seedAuth();
    serve({ body: RESP });
    render(<StockScreenPage />);
    await screen.findByTestId("screen-table");
    expect(rows()).toEqual(["AAA", "BBB", "CCC"]);
    expect(screen.getByTestId("screen-label-BBB").textContent).toBe("Vượt ngưỡng hồ sơ");
    expect(screen.getByTestId("screen-thresholds").textContent).toContain("Beta so với VN30 ≤ 1,20");
    expect(screen.getByTestId("screen-my-sectors").textContent).toContain("Ngân hàng 100%");
    expect(screen.getByTestId("screen-row-BBB").textContent).toContain("−62,3%");
    expect(screen.getByTestId("screen-row-CCC").textContent).toContain("—");
    expect(screen.getByTestId("screen-data").textContent).toContain("2026-12-03");
    expect(DENY_ACTION.exec(document.body.textContent!.toLowerCase())).toBeNull();
  });

  it("lọc theo nhãn chỉ ẩn/hiện, giữ thứ tự", async () => {
    seedAuth();
    serve({ body: RESP });
    render(<StockScreenPage />);
    await screen.findByTestId("screen-table");
    fireEvent.click(screen.getByRole("button", { name: "Vượt ngưỡng (1)" }));
    expect(rows()).toEqual(["BBB"]);
    fireEvent.click(screen.getByRole("button", { name: "Tất cả (3)" }));
    expect(rows()).toEqual(["AAA", "BBB", "CCC"]);
  });

  it("bấm mã → hiện lý do có số + lưu ý trùng ngành", async () => {
    seedAuth();
    serve({ body: RESP });
    render(<StockScreenPage />);
    fireEvent.click(await screen.findByRole("button", { name: "AAA" }));
    const why = screen.getByTestId("screen-why-AAA").textContent!;
    expect(why).toContain("ngưỡng 35% của bậc Tăng trưởng (AAA)");
    expect(why).toContain("không đổi nhãn");
  });

  it("câu tóm tắt có link #/channels; dữ liệu cũ có ghi chú", async () => {
    seedAuth();
    serve({ body: { ...RESP, summaryNote: "Không mã nào nằm trong mọi ngưỡng của bậc Bảo thủ: … Có thể xem các LOẠI kênh khác tại #/channels.", data: { ...RESP.data, stale: true } } });
    render(<StockScreenPage />);
    const s = await screen.findByTestId("screen-summary");
    expect(s.querySelector("a")!.getAttribute("href")).toBe("#/channels");
    expect(screen.getByTestId("screen-data").textContent).toContain("dữ liệu đã cũ");
  });

  it("khẩu vị thấp (defaultView collapsed): câu dẫn + bảng thu gọn, bấm mới mở", async () => {
    seedAuth();
    serve({ body: { ...RESP, profile: { ...RESP.profile, band: { id: "bao_thu", label: "Bảo thủ" } }, defaultView: "collapsed", guide: "Khẩu vị Bảo thủ ưu tiên giữ vốn. Xem #/channels." } });
    render(<StockScreenPage />);
    const g = await screen.findByTestId("screen-guide");
    expect(g.querySelector("a")!.getAttribute("href")).toBe("#/channels");
    expect(screen.queryByTestId("screen-table")).toBeNull();
    fireEvent.click(screen.getByTestId("screen-expand"));
    expect(rows()).toEqual(["AAA", "BBB", "CCC"]);
  });

  it("404 → CTA làm bảng hỏi; 503 → báo lỗi", async () => {
    seedAuth();
    serve({ status: 404, body: { error: "x" } });
    render(<StockScreenPage />);
    expect((await screen.findByTestId("screen-no-profile")).querySelector("a")!.getAttribute("href")).toBe("#/profile");
    cleanup();
    serve({ status: 503, body: { error: "Chưa có dữ liệu mã VN30" } });
    render(<StockScreenPage />);
    expect((await screen.findByRole("alert")).textContent).toContain("Lỗi");
  });
});
