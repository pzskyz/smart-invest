// @vitest-environment jsdom
// Test K1b — trang #/channels: render từ response, thứ tự cố định (không theo độ khớp), nhãn CHỮ + màu trung tính
// (không xanh/đỏ kiểu tín hiệu), chưa đo ghi rõ, nhãn "tổng hợp tham khảo, ngày …", GRI ngữ cảnh + lý do không thêm,
// 404 → CTA, deny-list toàn trang.
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ChannelFitResponse } from "@smart-invest/shared";
import ChannelsPage from "./ChannelsPage";
import MyAllocationPage from "./MyAllocationPage";
import { ALLOCATION } from "./investor.fixtures";
import { DENY_ACTION, DENY_NAMES, mockApi, seedAuth } from "./investor.testutil";

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
  localStorage.clear();
});

const STATIC = { liquidity: "Rút trước hạn mất lãi", typicalCost: "Không phí giữ", staticSource: "Bảng tĩnh", lockedTerm: false, pastLabel: "Kết quả quá khứ — không cam kết kết quả tương lai." };
const P = { startDate: "2020-01-02", endDate: "2025-12-31" };
function item(id: string, label: string, fit: ChannelFitResponse["items"][number]["fit"], over: Partial<ChannelFitResponse["items"][number]["measure"]> = {}, extra: Partial<ChannelFitResponse["items"][number]> = {}): ChannelFitResponse["items"][number] {
  return {
    id,
    label,
    fit,
    fitLabel: { khop: "Khớp hồ sơ của bạn", can_nhac: "Cân nhắc", lech: "Lệch hồ sơ của bạn", loai_theo_rang_buoc: "Loại theo lựa chọn của bạn" }[fit],
    reasons: [`Sụt giảm sâu nhất 2020–2025: −19,4% ≤ ngưỡng 20% của bậc Cân bằng (${id}).`, "Biến động năm 17,5% ≤ mức 20% bạn chọn."],
    context: [],
    measure: { measured: true, volAnn: 0.175, maxDrawdown: 0.194, worstYear: { year: 2021, ret: -0.049 }, cagr: 0.2155, period: P, measureSource: "Nguồn đo mẫu", notes: [], ...STATIC, ...over },
    ...extra,
  };
}
const RESP: ChannelFitResponse = {
  profile: { band: { id: "can_bang", label: "Cân bằng" }, volTolerance: 0.2, constraints: [], griTiltEnabled: true },
  limits: { drawdownLimit: 0.2, volLimit: 0.2 },
  gri: { value: 60, date: "2026-12-02", bandId: "nguy_co_cao", bandLabel: "Nguy cơ cao", stale: false, contextApplied: true, note: null },
  items: [
    item("tien_gui", "Tiền gửi có kỳ hạn", "khop", { volAnn: 0, maxDrawdown: 0, worstYear: null, cagr: 0.054, period: { startDate: "2026-11-14", endDate: "2026-11-14" } }),
    item("quy_trai_phieu", "Quỹ trái phiếu", "can_nhac", { measured: false, volAnn: null, maxDrawdown: null, worstYear: null, cagr: null, period: null }, { reasons: ["Chưa đo được: bộ dữ liệu chưa có chuỗi cho loại này."] }),
    item("quy_co_phieu", "Quỹ cổ phiếu / ETF", "lech", { volAnn: 0.218, maxDrawdown: 0.425 }),
    item("co_phieu_le", "Cổ phiếu riêng lẻ", "can_nhac", { volAnn: 0.218, maxDrawdown: 0.425 }, { context: ["GRI hiện ở Nguy cơ cao: biến động ngắn hạn thường lớn hơn bình thường (loại này có biến động năm 22%); chỉ là ngữ cảnh, không đổi nhãn."] }),
    item("vang", "Vàng", "khop"),
    item("crypto", "Tiền mã hoá", "loai_theo_rang_buoc"),
  ],
  staticUpdatedAt: "2026-12-03",
  pastLabel: "Kết quả quá khứ — không cam kết kết quả tương lai.",
  disclaimer: "Thông tin tham khảo về đặc tính từng LOẠI kênh, không phải tư vấn đầu tư; quá khứ không đảm bảo tương lai.",
};
const serve = (body: ChannelFitResponse) => mockApi((m, p) => (p === "/api/channel-fit" ? { body } : undefined));
const IDS = ["tien_gui", "quy_trai_phieu", "quy_co_phieu", "co_phieu_le", "vang", "crypto"];

describe("ChannelsPage", () => {
  it("6 thẻ đúng thứ tự response (không sắp theo độ khớp) + nhãn chữ", async () => {
    seedAuth();
    serve(RESP);
    render(<ChannelsPage />);
    const list = await screen.findByTestId("channels-list");
    const order = [...list.querySelectorAll("[data-testid^='channel-card-']")].map((e) => e.getAttribute("data-testid"));
    expect(order).toEqual(IDS.map((i) => `channel-card-${i}`));
    expect(screen.getByTestId("channel-fit-tien_gui").textContent).toBe("Khớp hồ sơ của bạn");
    expect(screen.getByTestId("channel-fit-quy_co_phieu").textContent).toBe("Lệch hồ sơ của bạn");
    expect(screen.getByTestId("channel-fit-crypto").textContent).toBe("Loại theo lựa chọn của bạn");
    // đảo thứ tự response → trang đảo theo (thứ tự lấy từ API, không tự sắp)
    cleanup();
    serve({ ...RESP, items: [...RESP.items].reverse() });
    render(<ChannelsPage />);
    const list2 = await screen.findByTestId("channels-list");
    expect([...list2.querySelectorAll("[data-testid^='channel-card-']")].map((e) => e.getAttribute("data-testid"))).toEqual(
      [...IDS].reverse().map((i) => `channel-card-${i}`),
    );
  });

  it("số đo (biến động, sụt giảm, năm tệ nhất, CAGR + nhãn quá khứ), kỳ đo + nguồn từ response", async () => {
    seedAuth();
    serve(RESP);
    render(<ChannelsPage />);
    const m = (await screen.findByTestId("channel-measure-vang")).textContent ?? "";
    expect(m).toContain("17,5%");
    expect(m).toContain("−19,4%");
    expect(m).toContain("2021: −4,9%");
    expect(m).toContain("21,6%");
    expect(screen.getByTestId("channel-card-vang").textContent).toContain("Kết quả quá khứ — không cam kết");
    const src = screen.getByTestId("channel-source-vang").textContent ?? "";
    expect(src).toContain("Nguồn đo mẫu");
    expect(src).toContain("2020-01-02 → 2025-12-31");
    expect(screen.getByTestId("channel-measure-tien_gui").textContent).toContain("0%");
    expect(screen.getByTestId("channel-measure-tien_gui").textContent).not.toContain("−0");
    expect(screen.getByTestId("channel-source-tien_gui").textContent).toContain("tại 2026-11-14");
  });

  it("tiền gửi: năm lịch tệ nhất = '—' kèm chú thích không áp dụng (không '2026: 0,0%')", async () => {
    seedAuth();
    serve(RESP);
    render(<ChannelsPage />);
    const w = (await screen.findByTestId("channel-worst-tien_gui")).textContent ?? "";
    expect(w).toContain("—");
    expect(w).toContain("không áp dụng");
    expect(w).not.toContain("2026");
    expect(screen.getByTestId("channel-worst-vang").textContent).toBe("2021: −4,9%");
  });

  it("kênh chưa đo ghi rõ 'Chưa đo — giả định', KHÔNG hiện số đo", async () => {
    seedAuth();
    serve(RESP);
    render(<ChannelsPage />);
    const u = await screen.findByTestId("channel-unmeasured-quy_trai_phieu");
    expect(u.textContent).toContain("Chưa đo");
    expect(u.textContent).toContain("giả định");
    expect(screen.queryByTestId("channel-measure-quy_trai_phieu")).toBeNull();
  });

  it("thanh khoản + phí gắn nhãn 'Tổng hợp tham khảo, ngày …' ở MỖI thẻ", async () => {
    seedAuth();
    serve(RESP);
    render(<ChannelsPage />);
    await screen.findByTestId("channels-list");
    for (const id of IDS) {
      const t = screen.getByTestId(`channel-static-${id}`).textContent ?? "";
      expect(t).toContain("Tổng hợp tham khảo, ngày 2026-12-03");
      expect(t).toContain("Thanh khoản");
      expect(t).toContain("Phí điển hình");
    }
  });

  it("'Vì sao' liệt kê reasons (cả hai kiểm) từ response", async () => {
    seedAuth();
    serve(RESP);
    render(<ChannelsPage />);
    const why = await screen.findByTestId("channel-why-vang");
    const t = why.textContent ?? "";
    expect(t).toContain("Sụt giảm sâu nhất 2020–2025: −19,4% ≤ ngưỡng 20% của bậc Cân bằng");
    expect(t).toContain("Biến động năm 17,5% ≤ mức 20% bạn chọn");
  });

  it("nhãn KHÔNG dùng màu tín hiệu xanh/đỏ (cả trang), chỉ slate/amber", async () => {
    seedAuth();
    const { container } = render(<ChannelsPage />);
    cleanup();
    serve(RESP);
    const r = render(<ChannelsPage />);
    await screen.findByTestId("channels-list");
    for (const id of IDS) {
      expect(screen.getByTestId(`channel-fit-${id}`).className).not.toMatch(/emerald|green|rose|red|lime|teal/);
    }
    const hit = /(?<![a-z])(emerald|green|rose|red|lime|teal)-/.exec(r.container.innerHTML);
    expect(hit?.[0] ?? null, "class màu tín hiệu").toBeNull();
    expect(container).toBeTruthy();
  });

  it("GRI: hiện dòng ngữ cảnh ở thẻ có; note lý do khi không thêm (stale)", async () => {
    seedAuth();
    serve(RESP);
    render(<ChannelsPage />);
    const ctx = await screen.findByTestId("channel-context-co_phieu_le");
    expect(ctx.textContent).toContain("GRI hiện ở Nguy cơ cao");
    expect(screen.queryByTestId("channel-context-vang")).toBeNull();
    expect(screen.getByTestId("channels-gri").textContent).toContain("chỉ là ngữ cảnh, không đổi nhãn");
    cleanup();
    serve({ ...RESP, gri: { ...RESP.gri, stale: true, contextApplied: false, note: "Dữ liệu GRI đã cũ — không thêm ngữ cảnh GRI." }, items: RESP.items.map((i) => ({ ...i, context: [] })) });
    render(<ChannelsPage />);
    expect((await screen.findByTestId("channels-gri")).textContent).toContain("Dữ liệu GRI đã cũ — không thêm ngữ cảnh GRI.");
    expect(screen.queryByTestId("channel-context-co_phieu_le")).toBeNull();
  });

  it("hồ sơ: ngưỡng sụt giảm + biến động chọn (hoặc 'không có số')", async () => {
    seedAuth();
    serve({ ...RESP, limits: { drawdownLimit: 0.5, volLimit: null }, profile: { ...RESP.profile, band: { id: "chu_dong", label: "Chủ động" }, volTolerance: null } });
    render(<ChannelsPage />);
    expect((await screen.findByTestId("channels-limit-dd")).textContent).toContain("50%");
    expect(screen.getByTestId("channels-limit-vol").textContent).toContain("không có số cụ thể");
    expect(screen.getByTestId("channels-profile").textContent).toContain("Chủ động");
  });

  it("disclaimer từ response; 404 → CTA làm bảng hỏi (#/profile)", async () => {
    seedAuth();
    serve(RESP);
    render(<ChannelsPage />);
    expect((await screen.findByTestId("channels-disclaimer")).textContent).toContain(RESP.disclaimer);
    cleanup();
    mockApi(() => ({ status: 404, body: { error: "Chưa có hồ sơ" } }));
    render(<ChannelsPage />);
    const cta = await screen.findByTestId("channels-no-profile");
    expect(within(cta).getByRole("link").getAttribute("href")).toBe("#/profile");
    expect(screen.getByTestId("channels-disclaimer").textContent).toContain("không phải tư vấn đầu tư");
  });

  it("deny-list TOÀN trang: không tên mã/sản phẩm/ngân hàng, không mua/bán/nên/khuyến nghị/tốt nhất", async () => {
    seedAuth();
    serve(RESP);
    const { container } = render(<ChannelsPage />);
    await screen.findByTestId("channels-list");
    const text = (container.textContent ?? "").toLowerCase();
    // 'etf' là tên LOẠI kênh theo đặc tả ("Quỹ cổ phiếu / ETF"), không phải sản phẩm → loại khỏi danh sách cấm.
    for (const w of DENY_NAMES.filter((x) => x !== "etf")) expect(text).not.toContain(w);
    expect(DENY_ACTION.exec(text)).toBeNull();
    expect(text).not.toMatch(/tốt nhất|khuyên|nắm giữ/);
  });
});

describe("liên kết từ #/my-allocation", () => {
  it("có link 'Xem đặc tính từng loại kênh' → #/channels", async () => {
    seedAuth();
    mockApi((m, p) => (p === "/api/my-allocation" ? { body: ALLOCATION } : undefined));
    render(<MyAllocationPage />);
    const a = await screen.findByTestId("allocation-channels-link");
    expect(a.getAttribute("href")).toBe("#/channels");
    expect(a.textContent).toContain("Xem đặc tính từng loại kênh");
  });
});
