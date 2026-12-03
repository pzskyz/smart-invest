// @vitest-environment jsdom
// Test J5b — trang #/my-allocation: render từ response mock (template J2 + nghiêng J3), Sharpe null → "—"
// + tooltip, nghiêng bật/tắt/không áp, lớp bị loại, "Vì sao" mở rộng, 404 → CTA, disclaimer, deny-list.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MyAllocationGapResponse, MyAllocationResponse } from "@smart-invest/shared";
import MyAllocationPage from "./MyAllocationPage";
import InvestorProfileCard from "./InvestorProfileCard";
import { ALLOCATION, ALLOCATION_TILTED, GAP_EMPTY, GAP_OK, GAP_ONLY_OUTSIDE, PROFILE } from "./investor.fixtures";
import { expectNoDenied, mockApi, seedAuth } from "./investor.testutil";

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
  localStorage.clear();
});

const serve = (body: MyAllocationResponse) =>
  mockApi((m, p) => (p === "/api/my-allocation" ? { body } : undefined));

describe("MyAllocationPage", () => {
  it("render bậc + dải + tỷ trọng giữa dải + chỉ số + nhãn quá khứ + giả định + giới hạn", async () => {
    seedAuth();
    serve(ALLOCATION);
    render(<MyAllocationPage />);
    const prof = await screen.findByTestId("allocation-profile");
    expect(prof.textContent).toContain("Cân bằng");
    expect(prof.textContent).toContain("Sinh lời ổn định");

    const vn = screen.getByTestId("row-co_phieu_vn");
    expect(vn.textContent).toContain("cổ phiếu VN");
    expect(vn.textContent).toContain("15–30%");
    expect(vn.textContent).toContain("22.0%");
    expect(screen.getByTestId("row-tien_gui").textContent).toContain("46.3%");

    const m = screen.getByTestId("allocation-metrics").textContent ?? "";
    expect(m).toContain("13.0%"); // CAGR
    expect(m).toContain("12.5%"); // sụt giảm tối đa
    expect(m).toContain("1.01"); // Sharpe
    expect(m).toContain("77 phiên");
    expect(screen.getByTestId("allocation-past-label").textContent).toBe(ALLOCATION.template.pastLabel);
    expect(screen.getByTestId("allocation-assumptions").textContent).toContain("lãi cố định giả định 6%/năm");
    expect(screen.getByTestId("allocation-limitations").textContent).toContain("1 chu kỳ");
    expectNoDenied(document.body.textContent ?? "");
  });

  it("Sharpe null → hiện '—' kèm tooltip 'không biến động — Sharpe không áp dụng' (không hiện số khổng lồ)", async () => {
    seedAuth();
    serve(ALLOCATION);
    render(<MyAllocationPage />);
    const perClass = await screen.findByTestId("allocation-perclass");
    const row = within(perClass).getByText("tiền gửi").closest("tr")!;
    const dash = within(row).getByText("—");
    expect(dash.getAttribute("title")).toBe("không biến động — Sharpe không áp dụng");
    expect(row.textContent).not.toMatch(/e\+|NaN|Infinity/);
    // lớp có biến động vẫn hiện số
    expect(within(within(perClass).getByText("vàng").closest("tr")!).getByText("0.60")).toBeTruthy();
  });

  it("nghiêng ÁP DỤNG: bảng trước/sau + mỗi điều chỉnh có lý do + so sánh có/không nghiêng", async () => {
    seedAuth();
    serve(ALLOCATION_TILTED);
    render(<MyAllocationPage />);
    const tbl = await screen.findByTestId("tilt-table");
    const vn = within(tbl).getByText("cổ phiếu VN").closest("tr")!;
    expect(vn.textContent).toContain("22.0%");
    expect(vn.textContent).toContain("12.0%");
    expect(vn.textContent).toContain("-10 điểm %");
    expect(within(tbl).getByText("tiền gửi").closest("tr")!.textContent).toContain("+12 điểm %");
    const reasons = screen.getByTestId("tilt-reasons");
    expect(within(reasons).getAllByRole("listitem")).toHaveLength(4);
    expect(reasons.textContent).toContain("phòng thủ mạnh hơn");
    expect(screen.getByTestId("allocation-gri").textContent).toContain("80.0");
    expect(screen.getByTestId("allocation-gri").textContent).toContain("Khủng hoảng");
    expect(screen.getByTestId("tilt-compare").textContent).toContain("Có nghiêng");
    expectNoDenied(document.body.textContent ?? "");
  });

  it("nghiêng TẮT → ghi rõ 'Đã tắt' và không hiện bảng nghiêng", async () => {
    seedAuth();
    serve({ ...ALLOCATION, tilt: { ...ALLOCATION.tilt, enabled: false, reasons: ["Công tắc nghiêng theo GRI đang TẮT — giữ template gốc."] } });
    render(<MyAllocationPage />);
    const off = await screen.findByTestId("tilt-off");
    expect(off.textContent).toContain("Đã tắt nghiêng theo GRI");
    expect(screen.queryByTestId("tilt-table")).toBeNull();
  });

  it("không áp (GRI thấp/stale) → hiện lý do guard + nhãn 'dữ liệu cũ' khi stale", async () => {
    seedAuth();
    serve({
      ...ALLOCATION,
      tilt: {
        ...ALLOCATION.tilt,
        gri: { value: 60.49, date: "2026-11-06", stale: true, bandId: "nguy_co_cao", bandLabel: "Nguy cơ cao" },
        reasons: ["GRI dữ liệu cũ (stale) — không đủ tin cậy để nghiêng; giữ template gốc (L2)."],
      },
    });
    render(<MyAllocationPage />);
    const box = await screen.findByTestId("tilt-not-applied");
    expect(box.textContent).toContain("dữ liệu cũ");
    expect(screen.getByTestId("allocation-gri").textContent).toContain("dữ liệu cũ");
  });

  it("lớp bị loại do ràng buộc → dòng 'Bị loại' + ghi chú", async () => {
    seedAuth();
    serve({
      ...ALLOCATION,
      excludedClasses: ["crypto"],
      constraintNotes: ["Ràng buộc A: ghi chú từ API."],
      template: { ...ALLOCATION.template, weights: ALLOCATION.template.weights.filter((w) => w.assetClass !== "crypto") },
    });
    render(<MyAllocationPage />);
    await screen.findByTestId("allocation-excluded");
    expect(screen.getByTestId("allocation-excluded").textContent).toContain("crypto");
    expect(screen.getByTestId("row-crypto").textContent).toContain("Bị loại");
    expect(screen.getByText("Ràng buộc A: ghi chú từ API.")).toBeTruthy();
  });

  it("'Vì sao': mỗi mục là 1 details, 'Mở tất cả' mở hết, 'Đóng tất cả' đóng hết", async () => {
    seedAuth();
    serve(ALLOCATION);
    render(<MyAllocationPage />);
    const box = await screen.findByTestId("allocation-why");
    const all = () => Array.from(box.querySelectorAll("details"));
    expect(all()).toHaveLength(ALLOCATION.why.length);
    expect(all().every((d) => !d.open)).toBe(true);
    fireEvent.click(within(box).getByRole("button", { name: "Mở tất cả" }));
    expect(all().every((d) => d.open)).toBe(true);
    expect(box.textContent).toContain("Tổng điểm 30 nằm trong dải [27, 34]");
    fireEvent.click(within(box).getByRole("button", { name: "Đóng tất cả" }));
    expect(all().every((d) => !d.open)).toBe(true);
  });

  it("disclaimer luôn hiển thị và lấy TỪ response", async () => {
    seedAuth();
    serve(ALLOCATION);
    render(<MyAllocationPage />);
    await screen.findByTestId("allocation-profile");
    expect(screen.getByTestId("allocation-disclaimer").textContent).toContain("(từ API)");
  });

  it("404 (chưa có hồ sơ) → CTA sang #/profile + disclaimer dự phòng vẫn hiện", async () => {
    seedAuth();
    mockApi((m, p) => (p === "/api/my-allocation" ? { status: 404, body: { error: "Chưa có hồ sơ" } } : undefined));
    render(<MyAllocationPage />);
    const box = await screen.findByTestId("allocation-no-profile");
    const cta = within(box).getByRole("link", { name: "Làm bảng hỏi 10 câu" }) as HTMLAnchorElement;
    expect(cta.getAttribute("href")).toBe("#/profile");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByTestId("allocation-disclaimer").textContent).toContain("KHÔNG phải tư vấn đầu tư");
    expectNoDenied(document.body.textContent ?? "");
  });

  it("lỗi 500 → báo lỗi, không hiện CTA", async () => {
    seedAuth();
    mockApi(() => ({ status: 500, body: { error: "Không tính được phân bổ" } }));
    render(<MyAllocationPage />);
    expect((await screen.findByRole("alert")).textContent).toContain("Không tính được phân bổ");
    expect(screen.queryByTestId("allocation-no-profile")).toBeNull();
  });
});

describe("InvestorProfileCard (Dashboard)", () => {
  it("có hồ sơ → 'Hồ sơ đầu tư của bạn: <bậc>' + link", async () => {
    seedAuth();
    mockApi((m, p) => (p === "/api/investor-profile" ? { body: PROFILE } : undefined));
    render(<InvestorProfileCard />);
    const card = await screen.findByTestId("investor-profile-card");
    expect(card.textContent).toContain("Hồ sơ đầu tư của bạn: Cân bằng");
    expect(within(card).getByRole("link", { name: /Phân bổ của TÔI/ }).getAttribute("href")).toBe("#/my-allocation");
  });

  it("chưa có hồ sơ (404) → CTA làm bảng hỏi", async () => {
    seedAuth();
    mockApi((m, p) => (p === "/api/investor-profile" ? { status: 404, body: { error: "x" } } : undefined));
    render(<InvestorProfileCard />);
    const card = await screen.findByTestId("investor-profile-card");
    expect(within(card).getByRole("link", { name: /Làm bảng hỏi/ }).getAttribute("href")).toBe("#/profile");
  });

  it("lỗi API → ẩn thẻ", async () => {
    seedAuth();
    mockApi(() => ({ status: 500, body: { error: "hỏng" } }));
    render(<InvestorProfileCard />);
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByTestId("investor-profile-card")).toBeNull();
  });
});

describe("J4 — mục 'So với tài sản hiện có'", () => {
  const serveGap = (gap: MyAllocationGapResponse | "404" | "500") =>
    mockApi((m, p) => {
      if (p === "/api/my-allocation") return { body: ALLOCATION };
      if (p === "/api/my-allocation/gap") {
        if (gap === "404") return { status: 404, body: { error: "chưa có hồ sơ" } };
        if (gap === "500") return { status: 500, body: { error: "gap hỏng" } };
        return { body: gap };
      }
      return undefined;
    });

  it("render bảng 5 lớp: số tiền, % hiện tại, dải, trạng thái bằng CHỮ, cờ lệch > 5 điểm %", async () => {
    seedAuth();
    serveGap(GAP_OK);
    render(<MyAllocationPage />);
    const tbl = await screen.findByTestId("gap-table");
    const td = within(tbl).getByTestId("gap-row-tien_gui");
    expect(td.textContent).toContain("700.000.000 VND");
    expect(td.textContent).toContain("70.0%");
    expect(td.textContent).toContain("40–55%");
    expect(td.textContent).toContain("Trên dải");
    expect(td.textContent).toContain("+15.0 điểm %");
    expect(within(td).getByTestId("gap-flag-tien_gui").textContent).toContain("lệch > 5 điểm %");
    // trong dải: không cờ, chữ "Trong dải"
    const vang = within(tbl).getByTestId("gap-row-vang");
    expect(vang.textContent).toContain("Trong dải");
    expect(within(vang).queryByTestId("gap-flag-vang")).toBeNull();
    // dưới dải
    const my = within(tbl).getByTestId("gap-row-co_phieu_my");
    expect(my.textContent).toContain("Dưới dải");
    expect(my.textContent).toContain("-10.0 điểm %");
    // thanh có aria-label đọc được
    expect(within(td).getByRole("img").getAttribute("aria-label")).toContain("Trên dải");
    expect(screen.getByTestId("gap-summary").textContent).toContain("1.000.000.000 VND");
    expect(screen.getByTestId("gap-summary").textContent).toContain("2 loại lệch > 5 điểm %");
  });

  it("câu mô tả chỉ cho loại bị cờ, đúng wording 'lệch so với phân bổ BẠN chọn' + 'cần bớt khoảng X VND ở loại Y'", async () => {
    seedAuth();
    serveGap(GAP_OK);
    render(<MyAllocationPage />);
    const msgs = await screen.findByTestId("gap-messages");
    expect(msgs.querySelectorAll("li")).toHaveLength(2);
    expect(msgs.textContent).toContain("lệch so với phân bổ BẠN chọn");
    expect(msgs.textContent).toContain("cần bớt khoảng 250.000.000 VND ở loại này");
    expect(msgs.textContent).toContain("cần thêm khoảng");
  });

  it("nhóm ngoài phạm vi, nợ phải trả (không trừ mẫu số) và unpriced hiển thị riêng", async () => {
    seedAuth();
    serveGap(GAP_OK);
    render(<MyAllocationPage />);
    const out = await screen.findByTestId("gap-outside");
    expect(out.textContent).toContain("bất động sản: 3.000.000.000 VND");
    expect(screen.getByTestId("gap-liabilities").textContent).toContain("30.000.000 VND");
    expect(screen.getByTestId("gap-liabilities").textContent).toContain("KHÔNG trừ vào mẫu số");
    expect(screen.getByTestId("gap-unpriced").textContent).toContain("2 tài sản chưa định giá được");
    expect(screen.getByTestId("gap-unpriced").textContent).toContain("không tính vào mẫu số");
  });

  it("'Vì sao' + bảng quy loại + disclaimer; toàn mục không có từ cấm", async () => {
    seedAuth();
    serveGap(GAP_OK);
    render(<MyAllocationPage />);
    const why = await screen.findByTestId("gap-why");
    expect(why.textContent).toContain("GIẢ ĐỊNH theo tiền tệ");
    expect(screen.getByTestId("gap-mapping").textContent).toContain("real_estate");
    expect(screen.getByTestId("gap-disclaimer").textContent).toContain("KHÔNG phải tư vấn đầu tư");
    expectNoDenied(screen.getByTestId("gap-section").textContent ?? "");
  });

  it("chưa có tài sản → trạng thái rỗng + hướng dẫn + link #/import (không bảng)", async () => {
    seedAuth();
    serveGap(GAP_EMPTY);
    render(<MyAllocationPage />);
    const empty = await screen.findByTestId("gap-empty");
    expect(empty.textContent).toContain("#/import");
    expect(within(empty).getByRole("link", { name: /Nhập tài sản/ }).getAttribute("href")).toBe("#/import");
    expect(screen.queryByTestId("gap-table")).toBeNull();
  });

  it("chỉ có tài sản ngoài phạm vi (mẫu số 0) → thông báo + nhóm ngoài phạm vi, không bảng, không NaN", async () => {
    seedAuth();
    serveGap(GAP_ONLY_OUTSIDE);
    render(<MyAllocationPage />);
    expect((await screen.findByTestId("gap-no-scope")).textContent).toContain("chưa so sánh được");
    expect(screen.getByTestId("gap-outside").textContent).toContain("bất động sản");
    expect(screen.queryByTestId("gap-table")).toBeNull();
    expect(screen.getByTestId("gap-section").textContent).not.toMatch(/NaN|Infinity/);
  });

  it("gap 404 → mục không hiện nội dung (các phần khác của trang vẫn render); gap 500 → báo lỗi trong mục", async () => {
    seedAuth();
    serveGap("404");
    const { unmount } = render(<MyAllocationPage />);
    await screen.findByTestId("allocation-profile");
    await waitFor(() => expect(screen.queryByText("Đang tải…")).toBeNull());
    expect(screen.queryByTestId("gap-table")).toBeNull();
    expect(screen.queryByTestId("gap-empty")).toBeNull();
    unmount();
    cleanup();
    serveGap("500");
    render(<MyAllocationPage />);
    const alerts = await screen.findAllByRole("alert");
    expect(alerts.some((a) => a.textContent?.includes("gap hỏng"))).toBe(true);
    expect(screen.getByTestId("allocation-profile")).toBeTruthy();
  });

  it("J4b: ghi rõ giá trị là vốn đã bỏ vào (chưa theo giá thị trường); cảnh báo tiền tệ ngoài danh sách", async () => {
    seedAuth();
    serveGap({ ...GAP_OK, warnings: [{ itemId: 7, itemName: "Khoản lạ", storedCurrency: "Khác", usedCurrency: "USD", reason: "hãy sửa tiền tệ" }] });
    render(<MyAllocationPage />);
    const basis = await screen.findByTestId("gap-basis");
    expect(basis.textContent).toContain("vốn đã bỏ vào");
    expect(basis.textContent).toContain("chưa theo giá thị trường");
    const warn = screen.getByTestId("gap-warnings");
    expect(warn.textContent).toContain("Khoản lạ");
    expect(warn.textContent).toContain("USD");
    fireEvent.click(screen.getByText("Vì sao ra các con số này", { selector: "summary" }));
    expect(screen.getByTestId("gap-section").textContent).not.toContain("tổng quy đổi VND");
    expectNoDenied(screen.getByTestId("gap-section").textContent ?? "");
  });

  it("nghiêng bật → ghi chú dải đã dịch", async () => {
    seedAuth();
    serveGap({ ...GAP_OK, tiltApplied: true });
    render(<MyAllocationPage />);
    expect((await screen.findByTestId("gap-tilt-note")).textContent).toContain("nghiêng GRI");
  });
});
