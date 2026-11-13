// @vitest-environment jsdom
// B3-N31 — test ImportWizard: wizard 3 bước (preview → commit) + lỗi API
// graceful + assumptions từ meta + groupId.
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

  it("AC4: source selection — SSI/TCBS/VNDirect options", () => {
    vi.stubGlobal("fetch", mockBoth(PREVIEW_OK, COMMIT_OK));
    seedAuth();
    render(<ImportWizard />);
    const select = screen.getByTestId("source-select") as HTMLSelectElement;
    expect(select.options.length).toBe(3);
    expect(select.options[0].text).toContain("SSI");
    expect(select.options[1].text).toContain("TCBS");
    expect(select.options[2].text).toContain("VNDirect");
  });
});
