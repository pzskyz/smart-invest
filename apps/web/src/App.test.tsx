// @vitest-environment jsdom
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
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
  { id: 10, userId: "00000000-0000-0000-0000-000000000001", name: "Danh mục CK", createdAt: "2026-10-29T03:00:00Z" },
];

describe("App — điều hướng Dashboard↔Assets", () => {
  afterEach(() => vi.unstubAllGlobals());

  beforeEach(() => {
    vi.stubGlobal("confirm", () => true);
    window.location.hash = "";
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

    // Nút 'Tài sản' trong nav; getAllByText vì có thể có nhiều match (nav + trang)
    fireEvent.click(screen.getAllByText("Tài sản")[0]);
    await waitFor(() => expect(screen.getByText("Thêm nhóm tài sản")).toBeTruthy());
    expect(window.location.hash).toBe("#assets");
  });
});
