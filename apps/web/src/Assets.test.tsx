// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Assets from "./Assets";

/**
 * si-assets-1 (D1 + D5) — trang Tài sản:
 *  - nhóm ĐỊNH SẴN theo loại, không tạo được nhóm thủ công trong UI;
 *  - không còn ô nhập nằm sẵn trong nhóm — chỉ hiện khi bấm "Thêm tài sản" (hộp thoại);
 *  - tài sản mới gửi KHÔNG kèm groupId (server tự đặt vào nhóm theo loại);
 *  - nhóm cũ (classCode null) hiển thị cuối trang, vẫn xóa được.
 */
afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});
beforeEach(() => localStorage.clear());

const CLASSES = [
  { id: 1, code: "cash", name: "Tiền mặt / Tiết kiệm", sortOrder: 1 },
  { id: 2, code: "gold", name: "Vàng / kim khí quý", sortOrder: 4 },
  { id: 3, code: "securities", name: "Chứng khoán (cổ phiếu, trái phiếu, quỹ/ETF)", sortOrder: 2 },
];

const GROUPS = [
  { id: 10, userId: "u1", name: "Tiền gửi & tiết kiệm", classCode: "cash", createdAt: "2026-12-01T00:00:00Z" },
  { id: 11, userId: "u1", name: "Vàng", classCode: "gold", createdAt: "2026-12-01T00:00:00Z" },
  { id: 12, userId: "u1", name: "Danh mục CK", classCode: null, createdAt: "2026-10-01T00:00:00Z" },
];

const ITEMS: Record<number, unknown[]> = {
  10: [
    {
      id: 101, classId: 1, groupId: 10, name: "Sổ tiết kiệm VCB", currency: "VND", unit: null,
      valuationMode: "manual", meta: null, createdAt: "2026-12-01T00:00:00Z",
      groupName: "Tiền gửi & tiết kiệm", assetClassCode: "cash", assetClassName: "Tiền mặt / Tiết kiệm", latestPrice: null,
    },
  ],
};

type Call = { url: string; init?: RequestInit };

function mockApi(overrides: { groups?: unknown[]; items?: Record<number, unknown[]> } = {}) {
  const calls: Call[] = [];
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const data =
      url.endsWith("/api/asset-classes") ? CLASSES
      : url.endsWith("/api/asset-groups/ensure") ? (overrides.groups ?? GROUPS)
      : url.includes("/api/asset-items?groupId=") ? ((overrides.items ?? ITEMS)[Number(new URL(url, "http://x").searchParams.get("groupId"))] ?? [])
      : url.includes("/transactions") ? []
      : url.endsWith("/api/asset-items/quick") ? { id: 999 }
      : [];
    return { ok: true, status: 200, json: async () => data };
  });
  vi.stubGlobal("fetch", fn);
  return calls;
}

const groupHeading = (name: string) => screen.getByRole("heading", { name: new RegExp(`^${name}`) });

describe("Assets — nhóm định sẵn (D1)", () => {
  it("gọi ensure khi tải trang và hiện nhóm định sẵn theo thứ tự server trả về", async () => {
    const calls = mockApi();
    render(<Assets />);
    await waitFor(() => expect(groupHeading("Tiền gửi & tiết kiệm")).toBeTruthy());
    expect(calls.some((c) => c.url.endsWith("/api/asset-groups/ensure") && c.init?.method === "POST")).toBe(true);
    const headings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(headings[0]).toMatch(/^Tiền gửi & tiết kiệm/);
    expect(headings[1]).toMatch(/^Vàng/);
  });

  it("KHÔNG có ô tạo nhóm thủ công", async () => {
    mockApi();
    render(<Assets />);
    await waitFor(() => expect(groupHeading("Vàng")).toBeTruthy());
    expect(screen.queryByLabelText("tên nhóm")).toBeNull();
    expect(screen.queryByRole("button", { name: "Thêm nhóm" })).toBeNull();
  });

  it("nhóm cũ nằm cuối trang, có nút Xóa nhóm; nhóm định sẵn thì không", async () => {
    mockApi();
    render(<Assets />);
    await waitFor(() => expect(groupHeading("Danh mục CK")).toBeTruthy());
    const headings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(headings[headings.length - 1]).toMatch(/^Danh mục CK/);
    expect(screen.getByRole("heading", { name: "Nhóm cũ" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Xóa nhóm" })).toHaveLength(1);
  });

  it("lỗi tải → hiện thông báo lỗi", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: false, status: 500, json: async () => ({ error: "mạng đứt" }) })),
    );
    render(<Assets />);
    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    expect(screen.getByRole("alert").textContent).toMatch(/mạng đứt/);
  });
});

describe("Assets — hộp thoại Thêm tài sản (D5)", () => {
  it("không có ô nhập nằm sẵn trong nhóm; bấm 'Thêm tài sản' mới mở hộp thoại", async () => {
    mockApi();
    render(<Assets />);
    await waitFor(() => expect(groupHeading("Vàng")).toBeTruthy());
    expect(screen.queryByLabelText("tên tài sản")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Thêm tài sản" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText("tên tài sản")).toBeTruthy();
    expect(within(dialog).getByLabelText("asset class")).toBeTruthy();
  });

  it("Escape hoặc nút Đóng đóng hộp thoại", async () => {
    mockApi();
    render(<Assets />);
    await waitFor(() => expect(groupHeading("Vàng")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Thêm tài sản" }));
    await screen.findByRole("dialog");
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "Thêm tài sản" }));
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: "Đóng" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("bấm 'Thêm vào nhóm này' ở nhóm trống → hộp thoại chọn sẵn loại của nhóm", async () => {
    mockApi();
    render(<Assets />);
    await waitFor(() => expect(groupHeading("Vàng")).toBeTruthy());
    // Chờ nhóm "Tiền gửi" nạp xong tài sản → chỉ còn nhóm "Vàng" là trống.
    await screen.findByText("Sổ tiết kiệm VCB");
    fireEvent.click(screen.getByRole("button", { name: "Thêm vào nhóm này" }));
    const dialog = await screen.findByRole("dialog");
    expect((within(dialog).getByLabelText("asset class") as HTMLSelectElement).value).toBe("gold");
  });

  it("gửi KHÔNG kèm groupId (server tự đặt vào nhóm theo loại) và đóng hộp thoại", async () => {
    const calls = mockApi();
    render(<Assets />);
    await waitFor(() => expect(groupHeading("Vàng")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Thêm tài sản" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("asset class"), { target: { value: "gold" } });
    fireEvent.change(within(dialog).getByLabelText("tên tài sản"), { target: { value: "Vàng SJC" } });
    fireEvent.change(within(dialog).getByLabelText("quick quantity"), { target: { value: "1" } });
    fireEvent.change(within(dialog).getByLabelText("quick price"), { target: { value: "8000000" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Thêm tài sản" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const post = calls.find((c) => c.url.endsWith("/api/asset-items/quick"));
    expect(post?.init?.method).toBe("POST");
    const body = JSON.parse(String(post?.init?.body)) as Record<string, unknown>;
    expect(body).not.toHaveProperty("groupId");
    expect(body).toMatchObject({ assetClassCode: "gold", name: "Vàng SJC", qty: "1", price: "8000000" });
  });
});
