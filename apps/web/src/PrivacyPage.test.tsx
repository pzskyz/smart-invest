// @vitest-environment jsdom
// Test A7 — trang #/privacy: nhật ký 50 dòng + phân trang, xuất JSON (tải file qua Bearer), xoá tài khoản 2 bước
// (mật khẩu + tick), 409 admin hiện lý do, thành công → onDeleted; deny-list.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import PrivacyPage from "./PrivacyPage";
import { DENY_ACTION, DENY_NAMES, mockApi, seedAuth } from "./investor.testutil";

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
  localStorage.clear();
});

const row = (id: number, action = "POST /api/asset-groups", summary: Record<string, unknown> = { status: 201, fields: ["name", "userId"] }) => ({
  id,
  at: "2026-12-03T10:00:00.000Z",
  action,
  entity: "asset_group",
  entityId: String(id),
  summary,
});

describe("PrivacyPage — nhật ký", () => {
  it("render dòng nhật ký: nhãn tiếng Việt + chi tiết CHỈ tên trường; mặc định gọi limit=50", async () => {
    seedAuth();
    const calls = mockApi((m, p) =>
      p === "/api/me/audit"
        ? { body: { items: [row(3), row(2, "POST /api/asset-items/:id/transactions", { status: 201, type: "revaluation", parentId: "9" }), row(1, "POST /api/auth/login", { result: "success" })], nextCursor: null } }
        : undefined,
    );
    render(<PrivacyPage />);
    const rows = await screen.findAllByTestId("audit-row");
    expect(rows).toHaveLength(3);
    expect(rows[0]!.textContent).toContain("Tạo nhóm tài sản");
    expect(rows[0]!.textContent).toContain("trường: name, userId");
    expect(rows[1]!.textContent).toContain("Thêm giao dịch");
    expect(rows[1]!.textContent).toContain("loại: revaluation");
    expect(rows[2]!.textContent).toContain("Đăng nhập");
    expect(rows[2]!.textContent).toContain("thành công");
    expect(calls.find((c) => c.path === "/api/me/audit")).toBeTruthy();
    expect(screen.queryByTestId("audit-more")).toBeNull();
  });

  it("phân trang: 'Xem thêm' gọi với cursor và NỐI dòng; hết cursor thì ẩn nút", async () => {
    seedAuth();
    const urls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL | Request) => {
        const u = new URL(String(url), "http://localhost");
        urls.push(u.pathname + u.search);
        const cur = u.searchParams.get("cursor");
        const body = cur ? { items: [row(1)], nextCursor: null } : { items: [row(3), row(2)], nextCursor: 2 };
        return { ok: true, status: 200, json: async () => body } as unknown as Response;
      }),
    );
    render(<PrivacyPage />);
    expect(await screen.findAllByTestId("audit-row")).toHaveLength(2);
    expect(urls[0]).toContain("limit=50");
    expect(urls[0]).not.toContain("cursor");
    fireEvent.click(screen.getByTestId("audit-more"));
    await waitFor(() => expect(screen.getAllByTestId("audit-row")).toHaveLength(3));
    expect(urls[1]).toContain("cursor=2");
    expect(screen.queryByTestId("audit-more")).toBeNull();
  });

  it("rỗng → thông báo; lỗi → alert", async () => {
    seedAuth();
    mockApi((m, p) => (p === "/api/me/audit" ? { body: { items: [], nextCursor: null } } : undefined));
    render(<PrivacyPage />);
    expect(await screen.findByTestId("audit-empty")).toBeTruthy();
    cleanup();
    mockApi(() => ({ status: 500, body: { error: "hỏng" } }));
    render(<PrivacyPage />);
    expect((await screen.findByRole("alert")).textContent).toContain("hỏng");
  });
});

describe("PrivacyPage — xuất dữ liệu", () => {
  it("bấm tải → gọi /api/me/export kèm Bearer, tạo link tải với tên file từ Content-Disposition", async () => {
    seedAuth();
    const seen: Array<{ url: string; auth: string | null }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const u = String(url);
        seen.push({ url: u, auth: new Headers(init?.headers).get("authorization") });
        if (u.includes("/api/me/export")) {
          return {
            ok: true,
            status: 200,
            headers: new Headers({ "content-disposition": 'attachment; filename="smart-invest-export-2026-12-03.json"' }),
            blob: async () => new Blob(["{}"], { type: "application/json" }),
          } as unknown as Response;
        }
        return { ok: true, status: 200, json: async () => ({ items: [], nextCursor: null }) } as unknown as Response;
      }),
    );
    const created: string[] = [];
    (URL as unknown as { createObjectURL: (b: Blob) => string }).createObjectURL = (b) => {
      created.push(b.type);
      return "blob:test";
    };
    (URL as unknown as { revokeObjectURL: (u: string) => void }).revokeObjectURL = () => {};
    const clicked: string[] = [];
    const orig = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      clicked.push(this.download);
    };
    try {
      render(<PrivacyPage />);
      await screen.findByTestId("audit-empty");
      fireEvent.click(screen.getByTestId("export-btn"));
      await waitFor(() => expect(screen.getByTestId("export-msg").textContent).toContain("smart-invest-export-2026-12-03.json"));
      expect(seen.find((s) => s.url.includes("/api/me/export"))!.auth).toBe("Bearer test-token");
      expect(clicked).toEqual(["smart-invest-export-2026-12-03.json"]);
      expect(created).toEqual(["application/json"]);
    } finally {
      HTMLAnchorElement.prototype.click = orig;
    }
  });
});

describe("PrivacyPage — xoá tài khoản (2 bước)", () => {
  const open = async () => {
    await screen.findByTestId("audit-empty");
    fireEvent.click(screen.getByTestId("delete-open"));
    return screen.findByTestId("delete-confirm");
  };
  const base = (h: (m: string, p: string, b: unknown) => { status?: number; body?: unknown } | undefined) =>
    mockApi((m, p, b) => (p === "/api/me/audit" ? { body: { items: [], nextCursor: null } } : h(m, p, b)));

  it("chưa mở khung xác nhận thì CHƯA gọi DELETE; nút xoá bị khoá tới khi tick + nhập mật khẩu", async () => {
    seedAuth();
    const calls = base(() => undefined);
    render(<PrivacyPage />);
    await open();
    const submit = screen.getByTestId("delete-submit") as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    fireEvent.change(screen.getByTestId("delete-password"), { target: { value: "mk" } });
    expect(submit.disabled).toBe(true); // chưa tick
    fireEvent.click(screen.getByTestId("delete-understood"));
    expect(submit.disabled).toBe(false);
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);
    // huỷ → đóng khung, reset
    fireEvent.click(screen.getByTestId("delete-cancel"));
    expect(screen.queryByTestId("delete-confirm")).toBeNull();
  });

  it("xoá thành công → DELETE /api/me body {password} → gọi onDeleted", async () => {
    seedAuth();
    const onDeleted = vi.fn();
    const calls = base((m, p) => (m === "DELETE" && p === "/api/me" ? { body: { deleted: true } } : undefined));
    render(<PrivacyPage onDeleted={onDeleted} />);
    await open();
    fireEvent.change(screen.getByTestId("delete-password"), { target: { value: "mat-khau-1" } });
    fireEvent.click(screen.getByTestId("delete-understood"));
    fireEvent.click(screen.getByTestId("delete-submit"));
    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
    const del = calls.find((c) => c.method === "DELETE")!;
    expect(del.path).toBe("/api/me");
    expect(del.body).toEqual({ password: "mat-khau-1" });
  });

  it("sai mật khẩu (403) hiện lỗi, KHÔNG gọi onDeleted; admin (409) hiện lý do", async () => {
    seedAuth();
    const onDeleted = vi.fn();
    base(() => ({ status: 403, body: { error: "Mật khẩu xác nhận không đúng" } }));
    render(<PrivacyPage onDeleted={onDeleted} />);
    await open();
    fireEvent.change(screen.getByTestId("delete-password"), { target: { value: "sai" } });
    fireEvent.click(screen.getByTestId("delete-understood"));
    fireEvent.click(screen.getByTestId("delete-submit"));
    expect((await screen.findByTestId("delete-error")).textContent).toContain("Mật khẩu xác nhận không đúng");
    expect(onDeleted).not.toHaveBeenCalled();
    cleanup();
    base(() => ({ status: 409, body: { error: "Không thể xoá tài khoản quản trị: đây là tài khoản quản trị duy nhất — xoá sẽ khoá bạn ngoài hệ thống." } }));
    render(<PrivacyPage onDeleted={onDeleted} />);
    await open();
    fireEvent.change(screen.getByTestId("delete-password"), { target: { value: "x" } });
    fireEvent.click(screen.getByTestId("delete-understood"));
    fireEvent.click(screen.getByTestId("delete-submit"));
    expect((await screen.findByTestId("delete-error")).textContent).toContain("tài khoản quản trị duy nhất");
    expect(onDeleted).not.toHaveBeenCalled();
  });
});

describe("PrivacyPage — deny-list toàn trang", () => {
  it("không mua/bán/nên/khuyến nghị, không tên mã/sản phẩm", async () => {
    seedAuth();
    mockApi((m, p) => (p === "/api/me/audit" ? { body: { items: [row(1)], nextCursor: 1 } } : undefined));
    const { container } = render(<PrivacyPage />);
    await screen.findAllByTestId("audit-row");
    fireEvent.click(screen.getByTestId("delete-open"));
    const text = (container.textContent ?? "").toLowerCase();
    for (const w of DENY_NAMES.filter((x) => x !== "etf")) expect(text).not.toContain(w);
    expect(DENY_ACTION.exec(text)).toBeNull();
  });
});
