// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { INVESTMENT_PRODUCTS_DISCLAIMER } from "@smart-invest/shared";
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

function mockApi(overrides: { groups?: unknown[]; items?: Record<number, unknown[]>; txs?: Record<number, unknown[]>; market?: unknown; refresh?: unknown; products?: unknown; classes?: unknown[] } = {}) {
  const calls: Call[] = [];
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const data =
      url.endsWith("/api/asset-classes") ? (overrides.classes ?? CLASSES)
      : url.endsWith("/api/asset-groups/ensure") ? (overrides.groups ?? GROUPS)
      : url.includes("/api/asset-items?groupId=") ? ((overrides.items ?? ITEMS)[Number(new URL(url, "http://x").searchParams.get("groupId"))] ?? [])
      : url.includes("/transactions") ? (overrides.txs?.[Number(/\/(\d+)\/transactions$/.exec(url)?.[1])] ?? [])
      : url.endsWith("/api/portfolio/summary") ? (overrides.market ?? { market: { items: [] } })
      : url.endsWith("/api/portfolio/refresh-prices") ? (overrides.refresh ?? { refreshed: [], failed: [] })
      : url.endsWith("/api/investment-products") ? (overrides.products ?? { products: [], disclaimer: INVESTMENT_PRODUCTS_DISCLAIMER, generatedAt: "2026-12-05T00:00:00.000Z" })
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

describe("Assets — số lượng × đơn giá (D4)", () => {
  // Vàng: mua 10 @ 8.000.000, bán 2 @ 8.500.000, giá snapshot 9.000.000.
  // → giữ 8 · giá vốn TB 8.000.000 · giá trị 72.000.000 · lãi +8.000.000 (+12,5%) · vốn đã bỏ vào 63.000.000.
  const GOLD = {
    id: 201, classId: 2, groupId: 11, name: "Vàng SJC", currency: "VND", unit: "chỉ",
    valuationMode: "auto", meta: { symbol: "SJC" }, createdAt: "2026-12-01T00:00:00Z",
    groupName: "Vàng", assetClassCode: "gold", assetClassName: "Vàng / kim khí quý", latestPrice: "9000000",
  };
  const goldTx = (id: number, type: string, qty: string, price: string, date: string) => ({ id, itemId: 201, type, qty, price, fee: "0", date, note: null });
  const GOLD_TXS = [
    goldTx(1, "buy", "10", "8000000", "2026-01-10T00:00:00Z"),
    goldTx(2, "sell", "2", "8500000", "2026-03-10T00:00:00Z"),
  ];
  // Số mà API (GET /api/portfolio/summary → market.items) trả cho CÙNG dữ liệu trên.
  const MARKET = {
    market: {
      items: [
        { itemId: 201, valueVND: 72_000_000, netInvestedVND: 63_000_000 },
        { itemId: 101, valueVND: 50_000_000, netInvestedVND: 50_000_000 },
      ],
    },
  };
  const rowOf = (name: string) => screen.getByText(name).closest("li") as HTMLElement;
  const norm = (el: HTMLElement) => (el.textContent ?? "").replace(/\s+/g, " ");

  it("dòng tài sản hiện SL · giá vốn TB · giá hiện tại · giá trị · lãi/lỗ · tỷ trọng — khớp số API trả", async () => {
    mockApi({ items: { 11: [GOLD] }, txs: { 201: GOLD_TXS }, market: MARKET });
    render(<Assets />);
    await screen.findByText("Vàng SJC");
    const row = norm(rowOf("Vàng SJC"));
    expect(row).toMatch(/Đang giữ: 8 chỉ/);
    expect(row).toMatch(/Giá vốn TB: 8[.,]000[.,]000/);
    expect(row).toMatch(/Giá hiện tại: 9[.,]000[.,]000/);
    expect(row).toMatch(/Giá trị: 72[.,]000[.,]000 ₫/);
    expect(row).toMatch(/Lãi\/lỗ so với giá vốn: ▲ \+8[.,]000[.,]000 ₫ \(\+12[,.]5%\)/);
    expect(row).toMatch(/Tỷ trọng nhóm: 100%/);
  });

  it("tổng nhóm lấy từ định giá thị trường của API (quy đổi VND), không tự cộng chéo tiền tệ", async () => {
    mockApi({ items: { 11: [GOLD] }, txs: { 201: GOLD_TXS }, market: MARKET });
    render(<Assets />);
    await screen.findByText("Vàng SJC");
    const total = norm(await screen.findByTestId("group-total-11"));
    expect(total).toMatch(/Tổng giá trị: 72[.,]000[.,]000 ₫/);
    expect(total).toMatch(/Vốn đã bỏ vào: 63[.,]000[.,]000 ₫/);
  });

  it("chưa có giá hiện tại: giá trị tạm theo vốn, lãi/lỗ để trống (—)", async () => {
    mockApi({ txs: { 101: [{ id: 1, itemId: 101, type: "deposit", qty: "1", price: "50000000", fee: "0", date: "2026-01-10T00:00:00Z", note: null }] } });
    render(<Assets />);
    await screen.findByText("Sổ tiết kiệm VCB");
    const row = norm(rowOf("Sổ tiết kiệm VCB"));
    expect(row).toMatch(/Giá hiện tại: — \(chưa có giá\)/);
    expect(row).toMatch(/Giá trị: 50[.,]000[.,]000 ₫ \(tạm theo vốn\)/);
    expect(row).toMatch(/Lãi\/lỗ so với giá vốn: —/);
  });

  it("lỗ: hiện dấu ▼ và dấu −, không dùng màu đỏ/xanh", async () => {
    // Giá snapshot 6.000.000 < giá vốn TB 8.000.000 → lỗ 20.000.000 (−25%).
    mockApi({
      items: { 11: [{ ...GOLD, latestPrice: "6000000" }] },
      txs: { 201: [goldTx(1, "buy", "10", "8000000", "2026-01-10T00:00:00Z")] },
      market: { market: { items: [{ itemId: 201, valueVND: 60_000_000, netInvestedVND: 80_000_000 }] } },
    });
    render(<Assets />);
    await screen.findByText("Vàng SJC");
    const row = rowOf("Vàng SJC");
    expect(norm(row)).toMatch(/Lãi\/lỗ so với giá vốn: ▼ −20[.,]000[.,]000 ₫ \(−25%\)/);
    expect(row.querySelector('[class*="text-red"], [class*="text-green"], [class*="emerald"]')).toBeNull();
  });

  it("hộp thoại xem trước giá trị = SL × đơn giá ngay khi gõ", async () => {
    mockApi();
    render(<Assets />);
    await waitFor(() => expect(groupHeading("Vàng")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Thêm tài sản" }));
    const dialog = await screen.findByRole("dialog");
    const preview = () => norm(within(dialog).getByTestId("value-preview"));
    expect(preview()).toMatch(/nhập đủ hai ô/);

    fireEvent.change(within(dialog).getByLabelText("quick quantity"), { target: { value: "2" } });
    fireEvent.change(within(dialog).getByLabelText("quick price"), { target: { value: "50000000" } });
    expect(preview()).toMatch(/Giá trị = 2 × 50[.,]000[.,]000 = 100[.,]000[.,]000 ₫/);
  });

  it("ghi giao dịch trong dòng tài sản cũng xem trước giá trị", async () => {
    mockApi({ items: { 11: [GOLD] }, txs: { 201: GOLD_TXS }, market: MARKET });
    render(<Assets />);
    await screen.findByText("Vàng SJC");
    fireEvent.click(screen.getByTestId("tx-201"));
    fireEvent.change(screen.getByLabelText("quantity"), { target: { value: "3" } });
    fireEvent.change(screen.getByLabelText("price"), { target: { value: "9000000" } });
    expect(norm(screen.getByTestId("value-preview"))).toMatch(/27[.,]000[.,]000 ₫/);
  });
});

describe("Assets — định giá tự động: nguồn + thời điểm (D3)", () => {
  const BTC = {
    id: 301, classId: 3, groupId: 13, name: "Bitcoin", currency: "VND", unit: null,
    valuationMode: "auto", meta: { symbol: "BTC" }, createdAt: "2026-12-01T00:00:00Z",
    groupName: "Crypto", assetClassCode: "crypto", assetClassName: "Crypto", latestPrice: "1310000000",
    latestPriceSource: "coingecko×usdvnd@2026-12-03", latestPriceAt: "2026-12-05T02:00:00.000Z",
  };
  const GOLD_ITEM = {
    id: 302, classId: 2, groupId: 11, name: "Vàng SJC", currency: "VND", unit: "chỉ",
    valuationMode: "auto", meta: null, createdAt: "2026-12-01T00:00:00Z",
    groupName: "Vàng", assetClassCode: "gold", assetClassName: "Vàng / kim khí quý", latestPrice: "11545000",
    latestPriceSource: "gc-futures×usdvnd@2026-12-03/2026-12-03", latestPriceAt: "2026-12-03T00:00:00.000Z",
  };
  const buy = (itemId: number, qty: string, price: string) => ({ id: itemId, itemId, type: "buy", qty, price, fee: "0", date: "2026-01-10T00:00:00Z", note: null });
  const CRYPTO_GROUP = { id: 13, userId: "u1", name: "Crypto", classCode: "crypto", createdAt: "2026-12-01T00:00:00Z" };
  const norm = (el: HTMLElement) => (el.textContent ?? "").replace(/\s+/g, " ");

  it("dòng crypto hiện nguồn + ngày của giá tự động", async () => {
    mockApi({ groups: [CRYPTO_GROUP], items: { 13: [BTC] }, txs: { 301: [buy(301, "0.5", "1000000000")] } });
    render(<Assets />);
    await screen.findByText("Bitcoin");
    const note = norm(screen.getByTestId("price-source"));
    expect(note).toContain("nguồn: CoinGecko × tỷ giá USD/VND (2026/12/03)");
    expect(note).toContain("giá ngày 05/12/2026");
    expect(note).not.toContain("giá đã cũ");
  });

  it("dòng vàng nhắc 'chưa gồm chênh lệch giá vàng trong nước'", async () => {
    mockApi({ items: { 11: [GOLD_ITEM] }, txs: { 302: [buy(302, "2", "11000000")] } });
    render(<Assets />);
    await screen.findByText("Vàng SJC");
    const note = norm(screen.getByTestId("price-source"));
    expect(note).toContain("Vàng kỳ hạn thế giới GC=F (2026/12/03) × tỷ giá USD/VND (2026/12/03)");
    expect(note).toContain("chưa gồm chênh lệch giá vàng trong nước");
  });

  it("giá cũ hơn 7 ngày → nhắc 'giá đã cũ'", async () => {
    mockApi({ items: { 11: [{ ...GOLD_ITEM, latestPriceAt: "2026-11-01T00:00:00.000Z" }] }, txs: { 302: [buy(302, "2", "11000000")] } });
    render(<Assets />);
    await screen.findByText("Vàng SJC");
    expect(norm(screen.getByTestId("price-source"))).toContain("giá đã cũ");
  });

  it("hộp thoại: gợi ý ô Mã theo loại tài sản", async () => {
    mockApi();
    render(<Assets />);
    await waitFor(() => expect(groupHeading("Vàng")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Thêm tài sản" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain("Mã chứng khoán");
    fireEvent.change(within(dialog).getByLabelText("asset class"), { target: { value: "gold" } });
    expect(dialog.textContent).toContain("Vàng không cần mã");
    fireEvent.change(within(dialog).getByLabelText("asset class"), { target: { value: "cash" } });
    expect(dialog.textContent).toContain("chưa định giá tự động");
  });

  it("'Làm mới giá' gọi API và hiện lý do cụ thể từng khoản chưa cập nhật được", async () => {
    const calls = mockApi({
      items: { 11: [GOLD_ITEM] },
      txs: { 302: [buy(302, "2", "11000000")] },
      refresh: {
        refreshed: [{ key: "GOLD_VND_CHI", symbol: null, name: "Vàng SJC", price: 11_545_000, source: "gc-futures×usdvnd@2026-12-03/2026-12-03", asOf: "2026-12-03T00:00:00.000Z" }],
        failed: [{ key: "BTC", symbol: "BTC", name: "Bitcoin", error: "nguồn giá không có dữ liệu cho mã này" }],
      },
    });
    render(<Assets />);
    await screen.findByText("Vàng SJC");
    fireEvent.click(screen.getByTestId("refresh-prices"));
    const note = await screen.findByTestId("refresh-note");
    expect(note.getAttribute("role")).toBe("alert");
    expect(norm(note)).toContain("Đã cập nhật giá 1 khoản.");
    expect(norm(note)).toContain("Bitcoin (BTC) — nguồn giá không có dữ liệu cho mã này");
    expect(calls.some((c) => c.url.endsWith("/api/portfolio/refresh-prices") && c.init?.method === "POST")).toBe(true);
  });
});

describe("Assets — sản phẩm đầu tư tham khảo (D2)", () => {
  const PRODUCT = (over: Record<string, unknown> = {}) => ({
    id: "vnindex", assetClassCode: "securities", name: "VN-Index", kind: "Chỉ số cổ phiếu niêm yết",
    avgReturnPct: 8.03, method: "CAGR lịch sử (giá đóng cửa)", period: { from: "2020-01-02", to: "2026-12-03" },
    source: "research/data/vnindex.csv — giá đóng cửa ngày", asOf: "2026-12-03",
    volatilityPct: 20.43, maxDrawdownPct: -40.34,
    riskNote: "Chỉ số thị trường (không phải một cổ phiếu cụ thể); biến động theo thị trường chung.",
    liquidity: "Cổ phiếu thành phần giao dịch trong phiên trên sàn.",
    nullReason: null, prefill: { assetClassCode: "securities", name: "Cổ phiếu niêm yết", symbol: null },
    ...over,
  });
  const BTC = PRODUCT({
    id: "btc", assetClassCode: "crypto", name: "Bitcoin (BTC)", kind: "Tiền mã hoá", avgReturnPct: 33.51,
    period: { from: "2020-01-01", to: "2026-12-03" }, source: "research/data/btc_usd.csv — giá đóng cửa ngày (USD)",
    volatilityPct: 60.01, maxDrawdownPct: -76.63, riskNote: "Số theo USD; biến động lịch sử lớn (xem cột biến động và sụt giảm tối đa).",
    liquidity: "Giao dịch 24/7 trên các sàn; thanh khoản thay đổi theo thời điểm.",
    prefill: { assetClassCode: "crypto", name: "Bitcoin", symbol: "BTC" },
  });
  const FUND = PRODUCT({
    id: "open-end-fund-etf", name: "Chứng chỉ quỹ mở / ETF", kind: "Quỹ đầu tư", avgReturnPct: null, period: null,
    source: "Chưa có nguồn dữ liệu", asOf: null, volatilityPct: null, maxDrawdownPct: null,
    nullReason: "Chưa có dữ liệu lịch sử quỹ mở/ETF trong research/data — không tính số thay thế.",
  });
  const card = () => screen.getByTestId("investment-products");
  const norm = (el: HTMLElement) => (el.textContent ?? "").replace(/\s+/g, " ");

  it("hiện lợi suất bình quân + kỳ + nguồn; sản phẩm thiếu dữ liệu hiện 'Chưa có số liệu' kèm lý do", async () => {
    mockApi({ products: { products: [PRODUCT(), BTC, FUND], disclaimer: INVESTMENT_PRODUCTS_DISCLAIMER, generatedAt: "2026-12-05T00:00:00.000Z" } });
    render(<Assets />);
    await screen.findByText("VN-Index");
    const text = norm(card());
    expect(text).toContain("+8,03%/năm");
    expect(text).toContain("02/01/2020 → 03/12/2026");
    expect(text).toContain("research/data/vnindex.csv");
    expect(text).toContain("+33,51%/năm");
    expect(text).toContain("-40,34%");
    expect(text).toContain("Chưa có số liệu");
    expect(text).toContain("Chưa có dữ liệu lịch sử quỹ mở/ETF");
    expect(text).not.toContain("null");
  });

  it("disclaimer 'kết quả quá khứ' luôn hiển thị, kể cả khi API lỗi", async () => {
    const fn = vi.fn(async (url: string) => {
      if (url.endsWith("/api/investment-products")) return { ok: false, status: 500, json: async () => ({ error: "boom" }) };
      const data = url.endsWith("/api/asset-classes") ? CLASSES
        : url.endsWith("/api/asset-groups/ensure") ? GROUPS
        : url.endsWith("/api/portfolio/summary") ? { market: { items: [] } }
        : [];
      return { ok: true, status: 200, json: async () => data };
    });
    vi.stubGlobal("fetch", fn);
    render(<Assets />);
    await waitFor(() => expect(norm(screen.getByTestId("products-error"))).toContain("Không tải được danh sách sản phẩm"));
    const notes = within(card()).getAllByRole("note").map(norm);
    expect(notes.some((n) => /kết quả quá khứ/i.test(n) && /KHÔNG phải khuyến nghị đầu tư/.test(n))).toBe(true);
  });

  it("lọc theo loại tài sản", async () => {
    mockApi({ products: { products: [PRODUCT(), BTC, FUND], disclaimer: INVESTMENT_PRODUCTS_DISCLAIMER, generatedAt: "" } });
    render(<Assets />);
    await screen.findByText("VN-Index");
    fireEvent.change(within(card()).getByLabelText("products filter"), { target: { value: "crypto" } });
    expect(norm(card())).toContain("Bitcoin (BTC)");
    expect(norm(card())).not.toContain("VN-Index");
  });

  it("'Thêm vào tài sản của tôi' mở hộp thoại với loại + tên + mã điền sẵn", async () => {
    // Danh sách loại có thêm crypto (fixture mặc định chỉ có 3 loại).
    mockApi({
      classes: [...CLASSES, { id: 4, code: "crypto", name: "Crypto", sortOrder: 3 }],
      products: { products: [BTC], disclaimer: INVESTMENT_PRODUCTS_DISCLAIMER, generatedAt: "" },
    });
    render(<Assets />);
    await screen.findByText("Bitcoin (BTC)");
    fireEvent.click(screen.getByRole("button", { name: "Thêm Bitcoin (BTC) vào tài sản của tôi" }));
    const dialog = await screen.findByRole("dialog");
    expect((within(dialog).getByLabelText("asset class") as HTMLSelectElement).value).toBe("crypto");
    expect((within(dialog).getByLabelText("tên tài sản") as HTMLInputElement).value).toBe("Bitcoin");
    expect((within(dialog).getByLabelText("symbol") as HTMLInputElement).value).toBe("BTC");
  });

  it("không có từ khuyên (mua/bán/nên/khuyến nghị) trong nội dung sản phẩm", async () => {
    mockApi({ products: { products: [PRODUCT(), BTC, FUND], disclaimer: INVESTMENT_PRODUCTS_DISCLAIMER, generatedAt: "" } });
    render(<Assets />);
    await screen.findByText("VN-Index");
    const text = norm(card()).replace(INVESTMENT_PRODUCTS_DISCLAIMER, "");
    expect(text).not.toMatch(/mua|bán|\bnên\b|khuyến nghị|tốt nhất|giá mục tiêu/i);
  });
});
