// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Dashboard from "./Dashboard";

type RouteHandler = (url: string, init?: RequestInit) => unknown;

function mockFetch(handler: RouteHandler) {
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    const data = handler(url, init);
    return { ok: true, status: 200, json: async () => data };
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

const CLASSES = [
  { id: 1, code: "cash", name: "Tiền mặt", sortOrder: 1 },
  { id: 2, code: "gold", name: "Vàng", sortOrder: 4 },
];

const GROUPS = [
  { id: 10, userId: "00000000-0000-0000-0000-000000000001", name: "Danh mục", createdAt: "2026-10-29T03:00:00Z" },
];

// 2 item: cash (sổ tiết kiệm buy 50M), gold (vàng buy 50M) → tổng 100M.
const ITEMS = [
  { id: 1, classId: 1, groupId: 10, name: "Sổ tiết kiệm VCB", currency: "VND", valuationMode: "manual", meta: null, createdAt: "2026-10-29T03:00:00Z" },
  { id: 2, classId: 2, groupId: 10, name: "Vàng SJC 1 chỉ", currency: "VND", valuationMode: "manual", meta: null, createdAt: "2026-10-29T03:00:00Z" },
];

function tx(itemId: number, type: string, qty: string, price: string) {
  return {
    id: itemId * 100 + Number(price),
    itemId,
    type,
    qty,
    price,
    fee: "0",
    date: "2026-10-01T03:00:00Z",
    note: null,
  };
}

describe("Dashboard — tổng quan tài sản", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("render tổng giá trị = tổng buy của các item; bảng phân bổ hiện đúng %", async () => {
    mockFetch((url) => {
      if (url.endsWith("/api/asset-classes")) return CLASSES;
      if (url.includes("/api/asset-groups")) return GROUPS;
      if (url.includes("/api/asset-items/1/transactions")) return [tx(1, "buy", "1", "50000000")];
      if (url.includes("/api/asset-items/2/transactions")) return [tx(2, "buy", "1", "50000000")];
      if (url.includes("/api/asset-items")) return ITEMS;
      return [];
    });

    render(<Dashboard userId="00000000-0000-0000-0000-000000000001" />);
    // Tổng = 50M + 50M = 100M VND. Intl format có thể khác giữa Node/jsdom, nên
    // kiểm tra qua text matcher linh hoạt: giá trị 9 chữ số 0 + ký tự đ物种.
    await waitFor(() => expect(screen.getAllByText(/100[.,0-9 ]*₫/).length).toBeGreaterThan(0));
    // Phân bổ: mỗi class 50% — dấu thập phân có thể là "." hoặc "," tuỳ locale;
    // getAllByText vì 2 class đều 50% nên có 2 phần tử trùng text.
    expect(screen.getAllByText(/50[.,]0%/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Tiền mặt")).toBeTruthy();
    expect(screen.getByText("Vàng")).toBeTruthy();
  });

  it("hiển thị nhãn 'chưa định giá tự động' khi chưa có snapshot nào", async () => {
    mockFetch((url) => {
      if (url.endsWith("/api/asset-classes")) return CLASSES;
      if (url.includes("/api/asset-groups")) return GROUPS;
      if (url.includes("/api/asset-items/1/transactions")) return [tx(1, "buy", "1", "1000000")];
      if (url.includes("/api/asset-items")) return ITEMS.slice(0, 1);
      return [];
    });

    render(<Dashboard userId="00000000-0000-0000-0000-000000000001" />);
    // Nhãn xuất hiện ít nhất 1 lần (caption tổng + mỗi item).
    await waitFor(() => expect(screen.getAllByText(/chưa định giá tự động/i).length).toBeGreaterThan(0));
  });
});
