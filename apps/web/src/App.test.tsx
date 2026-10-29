// @vitest-environment jsdom
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

// Mock fetch: trả dữ liệu API Module A.
// Cấu trúc response: { json: async () => data, ok: true/false, status: ... }
type RouteHandler = (url: string, init?: RequestInit) => unknown;

function mockFetch(handler: RouteHandler) {
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    const data = handler(url, init);
    return {
      ok: true,
      status: 200,
      json: async () => data,
    };
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

const SAMPLE_CLASSES = [
  { id: 1, code: "cash", name: "Tiền mặt / Tiết kiệm", sortOrder: 1 },
  { id: 2, code: "gold", name: "Vàng", sortOrder: 4 },
];

const SAMPLE_GROUPS = [
  { id: 10, userId: "00000000-0000-0000-0000-000000000001", name: "Danh mục CK", createdAt: "2026-10-29T03:00:00Z" },
];

describe("App — Module A UI", () => {
  afterEach(() => vi.unstubAllGlobals());

  beforeEach(() => {
    // jsdom không có confirm
    vi.stubGlobal("confirm", () => true);
  });

  it("render danh sách nhóm tài sản + dropdown asset class từ API", async () => {
    mockFetch((url) => {
      if (url.endsWith("/api/asset-classes")) return SAMPLE_CLASSES;
      if (url.includes("/api/asset-groups")) return SAMPLE_GROUPS;
      if (url.includes("/api/asset-items")) return [];
      return [];
    });
    render(<App />);
    await waitFor(() => expect(screen.getByText("Danh mục CK")).toBeTruthy());
    // Dropdown có 2 class
    const select = screen.getByLabelText("asset class");
    const opts = select.querySelectorAll("option");
    expect(opts).toHaveLength(3); // 1 placeholder + 2 class
    expect(screen.getByText("Tiền mặt / Tiết kiệm")).toBeTruthy();
    expect(screen.getByText("Vàng")).toBeTruthy();
  });

  it("submit form thêm nhóm → gọi POST /api/asset-groups đúng body", async () => {
    const fetchFn = mockFetch((url, init) => {
      if (url.endsWith("/api/asset-classes")) return SAMPLE_CLASSES;
      if (init?.method === "POST" && url.endsWith("/api/asset-groups")) {
        return { id: 99, userId: "00000000-0000-0000-0000-000000000001", name: "Nhóm mới", createdAt: "2026-10-29T04:00:00Z" };
      }
      if (url.includes("/api/asset-groups")) return SAMPLE_GROUPS;
      return [];
    });

    render(<App />);
    await waitFor(() => expect(screen.getByText("Danh mục CK")).toBeTruthy());

    // Dùng getAllByLabelText vì nhiều nhóm → nhiều input "tên nhóm";
    // form thêm nhóm nằm ở đầu trang (trong section "Thêm nhóm tài sản").
    const input = screen.getAllByLabelText("tên nhóm")[0];
    fireEvent.change(input, { target: { value: "Nhóm mới" } });
    fireEvent.submit(input.closest("form")!);

    await waitFor(() => {
      expect(fetchFn).toHaveBeenCalledWith(
        "http://127.0.0.1:3001/api/asset-groups",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            userId: "00000000-0000-0000-0000-000000000001",
            name: "Nhóm mới",
          }),
        }),
      );
    });
  });
});
