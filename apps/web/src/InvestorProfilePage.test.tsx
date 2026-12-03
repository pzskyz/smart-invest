// @vitest-environment jsdom
// Test J5b — trang #/profile: wizard render theo dữ liệu, xem lại → PUT, kết quả + điểm từng câu,
// công tắc nghiêng GRI, xoá 2 bước (DELETE thật), disclaimer từ API, deny-list toàn trang.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import InvestorProfilePage from "./InvestorProfilePage";
import { PROFILE, QUESTIONS } from "./investor.fixtures";
import { expectNoDenied, mockApi, seedAuth } from "./investor.testutil";

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
  localStorage.clear();
});

function routes(opts: { profile: boolean }) {
  let current = opts.profile ? PROFILE : null;
  return (method: string, path: string, body: unknown) => {
    if (path === "/api/investor-profile/questions") return { body: QUESTIONS };
    if (path === "/api/investor-profile" && method === "GET") {
      return current ? { body: current } : { status: 404, body: { error: "Chưa có hồ sơ nhà đầu tư" } };
    }
    if (path === "/api/investor-profile" && method === "PUT") {
      const b = body as { answers: Record<string, string>; griTiltEnabled?: boolean };
      current = { ...PROFILE, answers: b.answers, griTiltEnabled: b.griTiltEnabled ?? true };
      return { body: current };
    }
    if (path === "/api/investor-profile" && method === "DELETE") {
      current = null;
      return { body: { deleted: true } };
    }
    return undefined;
  };
}

const pick = (label: string) => fireEvent.click(screen.getByLabelText(label));

describe("InvestorProfilePage — wizard (chưa có hồ sơ)", () => {
  it("render câu hỏi TỪ API, Tiếp bị khoá tới khi chọn, đủ 3 bước + xem lại → PUT đúng body", async () => {
    seedAuth();
    const calls = mockApi(routes({ profile: false }));
    render(<InvestorProfilePage />);

    await screen.findByText("Mục tiêu chính của bạn khi đầu tư là gì?");
    expect(screen.getByTestId("wizard-progress").textContent).toBe("Câu 1/3");
    const next = screen.getByRole("button", { name: "Tiếp" }) as HTMLButtonElement;
    expect(next.disabled).toBe(true);
    pick("Tăng đều theo thời gian");
    expect(next.disabled).toBe(false);
    fireEvent.click(next);

    await screen.findByText("Bạn giữ tiền trong bao lâu?");
    expect(screen.getByTestId("wizard-progress").textContent).toBe("Câu 2/3");
    // quay lại giữ nguyên lựa chọn
    fireEvent.click(screen.getByRole("button", { name: "Quay lại" }));
    expect((screen.getByLabelText("Tăng đều theo thời gian") as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Tiếp" }));
    pick("Trên 10 năm");
    fireEvent.click(screen.getByRole("button", { name: "Tiếp" }));

    await screen.findByText("Bạn có loại tài sản nào không muốn sở hữu?");
    expect(screen.getByTestId("wizard-progress").textContent).toBe("Câu 3/3");
    pick("Không sở hữu crypto");
    fireEvent.click(screen.getByRole("button", { name: "Xem lại" }));

    // Xem lại: liệt kê đủ lựa chọn
    const list = await screen.findByTestId("review-list");
    expect(within(list).getByText("Tăng đều theo thời gian")).toBeTruthy();
    expect(within(list).getByText("Trên 10 năm")).toBeTruthy();
    expect(within(list).getByText("Không sở hữu crypto")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Lưu hồ sơ" }));
    await screen.findByTestId("profile-result");
    const put = calls.find((c) => c.method === "PUT")!;
    expect(put.body).toEqual({
      answers: { q_muc_tieu: "tang_deu", q_thoi_han: "dai", q_rang_buoc: "khong_crypto" },
      griTiltEnabled: false, // hồ sơ mới mặc định TẮT nghiêng GRI
    });
    expect(screen.getByTestId("profile-band").textContent).toBe("Cân bằng");
  });

  it("Xem lại: sửa 1 câu quay về đúng câu; chưa đủ câu thì khoá Lưu", async () => {
    seedAuth();
    mockApi(routes({ profile: false }));
    render(<InvestorProfilePage />);
    await screen.findByText("Mục tiêu chính của bạn khi đầu tư là gì?");
    pick("Giữ giá trị tiền");
    fireEvent.click(screen.getByRole("button", { name: "Tiếp" }));
    pick("Dưới 1 năm");
    fireEvent.click(screen.getByRole("button", { name: "Tiếp" }));
    pick("Không có ràng buộc");
    fireEvent.click(screen.getByRole("button", { name: "Xem lại" }));
    await screen.findByTestId("review-list");
    fireEvent.click(screen.getByRole("button", { name: "Sửa câu 2" }));
    await screen.findByText("Bạn giữ tiền trong bao lâu?");
    expect((screen.getByLabelText("Dưới 1 năm") as HTMLInputElement).checked).toBe(true);
  });

  it("disclaimer lấy TỪ API questions; deny-list toàn trang (câu hỏi + xem lại)", async () => {
    seedAuth();
    mockApi(routes({ profile: false }));
    render(<InvestorProfilePage />);
    await screen.findByText("Mục tiêu chính của bạn khi đầu tư là gì?");
    expect(screen.getByTestId("profile-disclaimer").textContent).toContain("(từ API questions)");
    expectNoDenied(document.body.textContent ?? "");
    pick("Giữ giá trị tiền");
    fireEvent.click(screen.getByRole("button", { name: "Tiếp" }));
    pick("Dưới 1 năm");
    fireEvent.click(screen.getByRole("button", { name: "Tiếp" }));
    pick("Không có ràng buộc");
    fireEvent.click(screen.getByRole("button", { name: "Xem lại" }));
    await screen.findByTestId("review-list");
    expectNoDenied(document.body.textContent ?? "");
  });
});

describe("InvestorProfilePage — đã có hồ sơ", () => {
  it("hiện bậc + điểm + dải + ràng buộc + điểm TỪNG câu + link sang phân bổ; disclaimer từ profile", async () => {
    seedAuth();
    mockApi(routes({ profile: true }));
    render(<InvestorProfilePage />);
    await screen.findByTestId("profile-result");
    expect(screen.getByTestId("profile-band").textContent).toBe("Cân bằng");
    expect(screen.getByText(/Tổng điểm/).textContent).toContain("9");
    expect(screen.getByText(/Tổng điểm/).textContent).toContain("7–11");
    expect(screen.getByTestId("profile-constraints").textContent).toContain("không crypto");

    const rows = within(screen.getByTestId("score-table")).getAllByRole("row");
    expect(rows).toHaveLength(1 + 3); // header + 3 câu
    expect(within(rows[1]!).getByText("Tăng đều theo thời gian")).toBeTruthy();
    expect(within(rows[1]!).getByText("3")).toBeTruthy();
    expect(within(rows[2]!).getByText("Trên 10 năm")).toBeTruthy();
    expect(within(rows[2]!).getByText("5")).toBeTruthy();

    const link = screen.getByRole("link", { name: /Xem phân bổ của TÔI/ }) as HTMLAnchorElement;
    expect(link.getAttribute("href")).toBe("#/my-allocation");
    expect(screen.getByTestId("profile-disclaimer").textContent).toContain("(từ API profile)");
    expectNoDenied(document.body.textContent ?? "");
  });

  it("công tắc Nghiêng theo GRI → PUT giữ nguyên đáp án, đổi griTiltEnabled", async () => {
    seedAuth();
    const calls = mockApi(routes({ profile: true }));
    render(<InvestorProfilePage />);
    await screen.findByTestId("profile-result");
    const sw = screen.getByRole("switch", { name: "Nghiêng theo GRI" });
    expect(sw.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(sw);
    await waitFor(() => expect(screen.getByRole("switch", { name: "Nghiêng theo GRI" }).getAttribute("aria-checked")).toBe("false"));
    const put = calls.find((c) => c.method === "PUT")!;
    expect(put.body).toEqual({ answers: PROFILE.answers, constraints: ["không crypto"], griTiltEnabled: false });
  });

  it("Sửa hồ sơ → wizard điền sẵn đáp án cũ", async () => {
    seedAuth();
    mockApi(routes({ profile: true }));
    render(<InvestorProfilePage />);
    await screen.findByTestId("profile-result");
    fireEvent.click(screen.getByRole("button", { name: "Sửa hồ sơ" }));
    await screen.findByText("Mục tiêu chính của bạn khi đầu tư là gì?");
    expect((screen.getByLabelText("Tăng đều theo thời gian") as HTMLInputElement).checked).toBe(true);
  });

  it("Xoá 2 bước: bấm Xoá chỉ hiện xác nhận (KHÔNG gọi DELETE), Huỷ không xoá, Xác nhận mới DELETE thật", async () => {
    seedAuth();
    const calls = mockApi(routes({ profile: true }));
    render(<InvestorProfilePage />);
    await screen.findByTestId("profile-result");

    fireEvent.click(screen.getByRole("button", { name: "Xoá hồ sơ" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);

    fireEvent.click(within(dialog).getByRole("button", { name: "Huỷ" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Xoá hồ sơ" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Xác nhận xoá" }));

    await screen.findByText("Mục tiêu chính của bạn khi đầu tư là gì?"); // về wizard trống
    expect(calls.filter((c) => c.method === "DELETE")).toHaveLength(1);
    expect(screen.getByRole("status").textContent).toContain("Đã xoá hồ sơ");
    expect(screen.queryByTestId("profile-result")).toBeNull();
    expect((screen.getByLabelText("Tăng đều theo thời gian") as HTMLInputElement).checked).toBe(false);
  });

  it("lỗi API (500) hiện thông báo, không văng", async () => {
    seedAuth();
    mockApi((m, p) => (p === "/api/investor-profile/questions" ? { body: QUESTIONS } : { status: 500, body: { error: "hỏng DB" } }));
    render(<InvestorProfilePage />);
    expect((await screen.findByRole("alert")).textContent).toContain("hỏng DB");
  });
});
