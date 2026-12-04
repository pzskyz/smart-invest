// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

type RouteHandler = (url: string, init?: RequestInit) => unknown;

function mockFetch(handler: RouteHandler) {
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    const data = handler(url, init);
    return { ok: true, status: 200, json: async () => data };
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

const SAMPLE_CLASSES = [
  { id: 1, code: "cash", name: "Tiền mặt / Tiết kiệm", sortOrder: 1 },
  { id: 2, code: "gold", name: "Vàng", sortOrder: 4 },
];

const SAMPLE_GROUPS = [
  { id: 10, userId: "00000000-0000-0000-0000-000000000001", name: "Danh mục CK", classCode: null, createdAt: "2026-10-29T03:00:00Z" },
];

describe("App — điều hướng Dashboard↔Assets", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    cleanup(); // B2-N16 — dọn DOM giữa test (guard làm test cũ đơm DOM cũ)
  });

  beforeEach(() => {
    vi.stubGlobal("confirm", () => true);
    window.location.hash = "";
    // B2-N16: guard login — seed token trước khi render
    localStorage.setItem("si_token", "test-token");
    localStorage.setItem(
      "si_user",
      JSON.stringify({ userId: "test-user-id", username: "tester" }),
    );
  });

  it("mặc định mở Dashboard, bấm 'Tài sản' chuyển sang trang Assets", async () => {
    mockFetch((url) => {
      if (url.endsWith("/api/asset-classes")) return SAMPLE_CLASSES;
      if (url.includes("/api/asset-groups")) return SAMPLE_GROUPS;
      if (url.includes("/api/asset-items")) return [];
      return [];
    });
    render(<App />);
    // Dashboard mặc định
    await waitFor(() => expect(screen.getByText("Tổng quan tài sản")).toBeTruthy());

    // Nav đã nhóm (si-ui-1): 'Tài sản' là CẢ tên nhóm lẫn nhãn route 'assets',
    // nên phải bấm đúng LINK trong nav — getByRole("link") không nhầm với
    // tiêu đề nhóm (button). Nhãn hiển thị của route giữ nguyên "Tài sản".
    fireEvent.click(screen.getByRole("link", { name: "Tài sản" }));
    // si-assets-1 (D1/D5): trang Tài sản không còn form "Thêm nhóm tài sản" — nhóm định sẵn,
    // thêm tài sản qua hộp thoại. Đổi mốc nhận diện trang sang nút "Thêm tài sản".
    await waitFor(() => expect(screen.getByRole("button", { name: "Thêm tài sản" })).toBeTruthy());
    expect(window.location.hash).toBe("#/assets");
  });

  it("B2-N16: gọi API gắn header Bearer từ si_token", async () => {
    const fn = mockFetch((url) => {
      if (url.endsWith("/api/asset-classes")) return SAMPLE_CLASSES;
      if (url.includes("/api/asset-groups")) return SAMPLE_GROUPS;
      if (url.includes("/api/asset-items")) return [];
      return [];
    });
    render(<App />);
    await waitFor(() => expect(screen.getByText("Tổng quan tài sản")).toBeTruthy());

    // fetch Dashboard gọi asset-classes có header Authorization Bearer
    const authCall = fn.mock.calls.find(([u]) =>
      String(u).endsWith("/api/asset-classes"),
    );
    const init = (authCall as unknown as [string, RequestInit])[1];
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer test-token");
  });

  it("B2-N16: logout → xoá token + quay về LoginPage", async () => {
    mockFetch((url) => {
      if (url.endsWith("/api/asset-classes")) return SAMPLE_CLASSES;
      if (url.includes("/api/asset-groups")) return SAMPLE_GROUPS;
      if (url.includes("/api/asset-items")) return [];
      return [];
    });
    render(<App />);
    await waitFor(() => expect(screen.getByText("Tổng quan tài sản")).toBeTruthy());

    fireEvent.click(screen.getByLabelText("logout"));

    expect(localStorage.getItem("si_token")).toBeNull();
    expect(screen.getByLabelText("login form")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Đăng nhập" })).toBeTruthy();
  });

  it("B2-N16: chưa có token → LoginPage hiện thay Dashboard", () => {
    localStorage.clear();
    render(<App />);
    expect(screen.getByRole("button", { name: "Đăng nhập" })).toBeTruthy();
    expect(screen.queryByText("Tổng quan tài sản")).toBeNull();
  });
});
