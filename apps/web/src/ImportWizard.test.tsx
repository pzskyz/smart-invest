// @vitest-environment jsdom
// B3-N31 — test ImportWizard: wizard 3 bước (preview → commit) + lỗi API
// graceful + assumptions từ meta + groupId.
// B3-N36 — I2 phần 2: option nguồn "Template điền tay" + sample hiển thị +
// flow preview/commit nguyên vẹn với source='template'.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ImportWizard from "./ImportWizard";

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  cleanup();
});

const AUTH = { userId: "00000000-0000-0000-0000-000000000001", username: "importuser" };

function seedAuth(): void {
  localStorage.setItem("si_token", "test-token");
  localStorage.setItem("si_user", JSON.stringify(AUTH));
}

const GROUPS = [
  { id: 10, userId: AUTH.userId, name: "Danh mục CK", createdAt: "2026-11-01T00:00:00Z" },
];

const PREVIEW_OK = {
  preview: [
    { type: "buy", qty: 100, price: 90_000, fee: 15_000, date: "2025-03-01", note: "SSI: mua" },
    { type: "sell", qty: 50, price: 95_000, fee: 16_000, date: "2025-03-02", note: "SSI: bán" },
  ],
  errors: [{ line: 4, reason: "Date sai format: xyz" }],
  meta: {
    source: "ssi",
    totalLines: 4,
    okLines: 2,
    errorLines: 1,
    assumptions: ["SSI: giả định cột theo file xuất iBoard — CẦN XÁC MINH với file thật."],
  },
  disclaimer: "Chỉ dùng nội bộ — KHÔNG tư vấn đầu tư.",
};

const COMMIT_OK = { imported: 2, skipped: 1, errorLines: 1, disclaimer: "Chỉ dùng nội bộ." };

// B3-N36 — preview trả về cho nguồn template (meta.source + assumptions thật
// theo shape API import preview B3-N30; engine template B3-N35 map 4 type).
const PREVIEW_TEMPLATE = {
  preview: [
    { type: "buy", qty: 100, price: 88_000, fee: 15_000, date: "2026-12-01", note: "template: mua" },
    { type: "sell", qty: 50, price: 92_000, fee: 8_000, date: "2026-12-05", note: "template: bán" },
    { type: "dividend", qty: 0, price: 120_000, fee: 0, date: "2026-12-20", note: "template: cổ tức" },
  ],
  errors: [],
  meta: {
    source: "template",
    totalLines: 4,
    okLines: 3,
    errorLines: 0,
    assumptions: [
      "Template điền tay: cổ tức/phí ghi giá trị vào cột Giá — CẦN XÁC MINH với sổ giao dịch thật.",
    ],
  },
  disclaimer: "Chỉ dùng nội bộ — KHÔNG tư vấn đầu tư.",
};

/** Bóc request body JSON của một fetch call — runtime fetch(url, init) ghi đủ
 * cặp args vào mock.calls dù signature mock chỉ khai url (cast để đọc init) */
function callBody(
  fetchFn: ReturnType<typeof vi.fn>,
  keyword: string,
): Record<string, unknown> | null {
  const calls = fetchFn.mock.calls as unknown as Array<[string, RequestInit?]>;
  const call = calls.find(([u]) => String(u).includes(keyword));
  if (!call) return null;
  try {
    return JSON.parse(String(call[1]?.body ?? "")) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function mockBoth(previewData: unknown, commitData: unknown, groups: unknown = GROUPS) {
  return vi.fn(async (url: string | URL | Request) => {
    const u = String(url);
    const data = u.includes("/api/import/preview")
      ? previewData
      : u.includes("/api/import/commit")
        ? commitData
        : u.includes("/api/asset-groups")
          ? groups
          : {};
    return { ok: true, status: 200, json: async () => data } as unknown as Response;
  });
}

describe("ImportWizard — I1 phần 3 (B3-N31)", () => {
  it("AC1: bước 1 render — chọn nguồn + dán CSV + nút Preview", async () => {
    vi.stubGlobal("fetch", mockBoth(PREVIEW_OK, COMMIT_OK));
    seedAuth();
    render(<ImportWizard />);
    expect(screen.getByTestId("wizard-steps")).toBeTruthy();
    expect(screen.getByTestId("source-select")).toBeTruthy();
    expect(screen.getByTestId("csv-input")).toBeTruthy();
    expect(screen.getByTestId("btn-preview")).toBeTruthy();
  });

  it("AC2: dán CSV → Preview → bảng transactions + errors theo dòng + assumptions (AC4)", async () => {
    const fetchFn = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      const data = u.includes("/api/import/preview")
        ? PREVIEW_OK
        : u.includes("/api/asset-groups")
          ? GROUPS
          : {};
      return { ok: true, status: 200, json: async () => data } as unknown as Response;
    });
    vi.stubGlobal("fetch", fetchFn);
    seedAuth();

    render(<ImportWizard />);
    fireEvent.change(screen.getByTestId("csv-input"), {
      target: { value: "csv content" },
    });
    fireEvent.click(screen.getByTestId("btn-preview"));

    await waitFor(() => expect(screen.getByTestId("step2")).toBeTruthy());

    // Bảng transactions
    expect(screen.getByTestId("preview-table")).toBeTruthy();
    expect(screen.getByText("buy")).toBeTruthy();
    expect(screen.getByText("sell")).toBeTruthy();

    // AC2: errors theo dòng — tô đỏ trong khung riêng
    expect(screen.getByTestId("import-errors")).toBeTruthy();
    expect(screen.getByText(/Dòng 4: Date sai format/)).toBeTruthy();

    // AC4: assumptions từ meta hiển thị
    expect(screen.getByTestId("import-assumptions").textContent).toContain(
      "CẦN XÁC MINH",
    );

    // Đi bước 3 — fetch asset-groups được gọi
    fireEvent.click(screen.getByTestId("btn-goto-step3"));
    await waitFor(() => {
      expect(fetchFn.mock.calls.some(([u]) => String(u).includes("/api/asset-groups"))).toBe(true);
    });
    expect(screen.getByTestId("step3")).toBeTruthy();
  });

  it("AC3: bước 3 chọn group → commit → imported/skipped hiển thị", async () => {
    vi.stubGlobal("fetch", mockBoth(PREVIEW_OK, COMMIT_OK));
    seedAuth();

    render(<ImportWizard />);
    fireEvent.change(screen.getByTestId("csv-input"), { target: { value: "csv" } });
    fireEvent.click(screen.getByTestId("btn-preview"));
    await waitFor(() => expect(screen.getByTestId("step2")).toBeTruthy());

    fireEvent.click(screen.getByTestId("btn-goto-step3"));
    await waitFor(() => expect(screen.getByTestId("step3")).toBeTruthy());

    // Group đã auto-select (data[0])
    fireEvent.click(screen.getByTestId("btn-commit"));
    await waitFor(() => expect(screen.getByTestId("commit-result")).toBeTruthy());
    expect(screen.getByTestId("commit-summary").textContent).toContain("Imported: 2");
    expect(screen.getByTestId("commit-summary").textContent).toContain("Skipped: 1");
  });

  it("AC5: preview API lỗi 400 → thông báo từ body.error, không crash", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return {
          ok: false,
          status: 400,
          json: async () => ({ error: "Header thiếu cột bắt buộc: date" }),
        } as unknown as Response;
      }),
    );
    seedAuth();

    render(<ImportWizard />);
    fireEvent.change(screen.getByTestId("csv-input"), { target: { value: "csv" } });
    fireEvent.click(screen.getByText("Preview"));

    await waitFor(() => {
      expect(screen.getByText(/Header thiếu cột bắt buộc/)).toBeTruthy();
    });
    // Vẫn ở bước 1 — không crash
    expect(screen.getByTestId("step1")).toBeTruthy();
  });

  it("AC4: source selection — SSI/TCBS/VNDirect/Template options", () => {
    vi.stubGlobal("fetch", mockBoth(PREVIEW_OK, COMMIT_OK));
    seedAuth();
    render(<ImportWizard />);
    const select = screen.getByTestId("source-select") as HTMLSelectElement;
    expect(select.options.length).toBe(4);
    expect(select.options[0].text).toContain("SSI");
    expect(select.options[1].text).toContain("TCBS");
    expect(select.options[2].text).toContain("VNDirect");
    expect(select.options[3].text).toContain("Template điền tay");
  });
});

describe("ImportWizard — nguồn Template điền tay (B3-N36)", () => {
  it("AC1: chọn template → sample hiển thị (khớp TEMPLATE_CSV) + placeholder đổi + điền mẫu thử", () => {
    vi.stubGlobal("fetch", mockBoth(PREVIEW_TEMPLATE, COMMIT_OK));
    seedAuth();
    render(<ImportWizard />);

    // Ban đầu bước 1 chỉ label CSV CTCK — chưa có khối sample
    expect(screen.queryByTestId("template-sample")).toBeNull();

    // Chọn nguồn template
    fireEvent.change(screen.getByTestId("source-select"), { target: { value: "template" } });

    // Sample hiển thị: header + 3 dòng ví dụ (shape khớp TEMPLATE_CSV B3-N35)
    const sample = screen.getByTestId("template-sample");
    expect(sample.textContent).toContain("Ngày,Loại,Mã,Số lượng,Giá,Phí");
    expect(sample.textContent).toContain("01/12/2026,mua,VCB,100,88000,15000");
    expect(sample.textContent).toContain("05/12/2026,bán,VCB,50,92000,8000");
    expect(sample.textContent).toContain("20/12/2026,cổ tức,VCB,,120000,");
    expect(screen.getByTestId("btn-fill-sample")).toBeTruthy();

    // Placeholder textarea đổi theo nguồn
    const input = screen.getByTestId("csv-input") as HTMLTextAreaElement;
    expect(input.placeholder).toContain("template đã điền");

    // Nút "Điền mẫu thử" đổ sample vào textarea
    fireEvent.click(screen.getByTestId("btn-fill-sample"));
    expect(input.value).toContain("Ngày,Loại,Mã,Số lượng,Giá,Phí");
    expect(input.value).toContain("mua,VCB");
  });

  it("AC1+AC2: template preview — fetch body source='template' + assumptions hiển thị + bảng 3 loại", async () => {
    const fetchFn = mockBoth(PREVIEW_TEMPLATE, COMMIT_OK);
    vi.stubGlobal("fetch", fetchFn);
    seedAuth();
    render(<ImportWizard />);

    fireEvent.change(screen.getByTestId("source-select"), { target: { value: "template" } });
    fireEvent.click(screen.getByTestId("btn-fill-sample"));
    fireEvent.click(screen.getByTestId("btn-preview"));

    await waitFor(() => expect(screen.getByTestId("step2")).toBeTruthy());

    // Fetch preview gửi đúng source='template' + nội dung template trong body
    const body = callBody(fetchFn, "/api/import/preview");
    expect(body).not.toBeNull();
    expect(body?.source).toBe("template");
    expect(String(body?.csv)).toContain("Ngày,Loại,Mã,Số lượng,Giá,Phí");

    // Meta nguồn template + assumptions hiển thị (CẦN XÁC MINH)
    expect(screen.getByTestId("import-meta").textContent).toContain("template");
    expect(screen.getByTestId("import-assumptions").textContent).toContain(
      "CẦN XÁC MINH",
    );

    // Bảng transactions hiển thị cả 3 loại engine template map
    expect(screen.getByText("buy")).toBeTruthy();
    expect(screen.getByText("sell")).toBeTruthy();
    expect(screen.getByText("dividend")).toBeTruthy();
    expect(screen.queryByTestId("import-errors")).toBeNull();
  });

  it("AC2: template flow nguyên vẹn — preview → chọn group → commit source='template'", async () => {
    const fetchFn = mockBoth(PREVIEW_TEMPLATE, COMMIT_OK);
    vi.stubGlobal("fetch", fetchFn);
    seedAuth();
    render(<ImportWizard />);

    fireEvent.change(screen.getByTestId("source-select"), { target: { value: "template" } });
    fireEvent.click(screen.getByTestId("btn-fill-sample"));
    fireEvent.click(screen.getByTestId("btn-preview"));
    await waitFor(() => expect(screen.getByTestId("step2")).toBeTruthy());

    fireEvent.click(screen.getByTestId("btn-goto-step3"));
    await waitFor(() => expect(screen.getByTestId("step3")).toBeTruthy());

    fireEvent.click(screen.getByTestId("btn-commit"));
    await waitFor(() => expect(screen.getByTestId("commit-result")).toBeTruthy());
    expect(screen.getByTestId("commit-summary").textContent).toContain("Imported: 2");

    // Commit gửi đúng source='template' + groupId từ group API
    const body = callBody(fetchFn, "/api/import/commit");
    expect(body).not.toBeNull();
    expect(body?.source).toBe("template");
    expect(body?.groupId).toBe(10);
    expect(String(body?.csv)).toContain("cổ tức,VCB");
  });
});
