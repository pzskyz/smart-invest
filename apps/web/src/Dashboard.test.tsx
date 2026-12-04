// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Dashboard from "./Dashboard";

// Dọn DOM giữa mọi test — vitest globals off nên @testing-library không tự cleanup.
afterEach(cleanup);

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
// Shape AssetItemWithPrice (B2-N07): thêm groupName + assetClassCode + assetClassName + latestPrice.
function makeItem(overrides: Partial<{
  id: number; classId: number; groupId: number; name: string; currency: string;
  valuationMode: string; meta: unknown; createdAt: string; groupName: string;
  assetClassCode: string; assetClassName: string; latestPrice: string | null;
}> & { id: number; classId: number; name: string }) {
  return {
    id: overrides.id,
    classId: overrides.classId,
    groupId: overrides.groupId ?? 10,
    name: overrides.name,
    currency: overrides.currency ?? "VND",
    valuationMode: (overrides.valuationMode ?? "manual") as "auto" | "manual",
    meta: (overrides.meta ?? null) as Record<string, unknown> | null,
    createdAt: overrides.createdAt ?? "2026-10-29T03:00:00Z",
    groupName: overrides.groupName ?? "Danh mục",
    assetClassCode: overrides.assetClassCode ?? "cash",
    assetClassName: overrides.assetClassName ?? "Tiền mặt",
    latestPrice: overrides.latestPrice ?? null,
  };
}

// ITEMS mặc định: latestPrice null → Dashboard dùng fallback giá từ transactions.
const ITEMS = [
  makeItem({ id: 1, classId: 1, name: "Sổ tiết kiệm VCB", assetClassCode: "cash", assetClassName: "Tiền mặt", latestPrice: null }),
  makeItem({ id: 2, classId: 2, name: "Vàng SJC 1 chỉ", assetClassCode: "gold", assetClassName: "Vàng", latestPrice: null }),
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
      // B2-N08: Dashboard gọi /api/asset-items?userId= — khớp pattern dưới.
      if (url.includes("/api/asset-items/1/transactions")) return [tx(1, "buy", "1", "50000000")];
      if (url.includes("/api/asset-items/2/transactions")) return [tx(2, "buy", "1", "50000000")];
      if (url.includes("/api/asset-items")) return ITEMS;
      if (url.includes("/api/portfolio/summary"))
        return { totalVND: 100_000_000, byCurrency: [{ currency: "VND", amount: 100_000_000, amountVND: 100_000_000 }], unpriced: [], disclaimer: "" };
      return [];
    });

    render(<Dashboard userId="00000000-0000-0000-0000-000000000001" />);
    // B3-N32: summary API trả totalVND 100M (khớp fallback fallback tx)
    await waitFor(() => expect(screen.getAllByText(/100[.,0-9 ]*₫/).length).toBeGreaterThan(0));
    expect(screen.getAllByText(/50[.,]0%/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Tiền mặt")).toBeTruthy();
    expect(screen.getByText("Vàng")).toBeTruthy();
  });

  it("J4b: tổng từ summary ghi đúng bản chất 'vốn đã bỏ vào (giá vốn ròng), chưa theo giá thị trường' + cảnh báo tiền tệ ngoài danh sách", async () => {
    mockFetch((url) => {
      if (url.endsWith("/api/asset-classes")) return CLASSES;
      if (url.includes("/api/asset-groups")) return GROUPS;
      if (url.includes("/api/asset-items/1/transactions")) return [tx(1, "buy", "1", "50000000")];
      if (url.includes("/api/asset-items/2/transactions")) return [tx(2, "buy", "1", "50000000")];
      if (url.includes("/api/asset-items")) return ITEMS;
      if (url.includes("/api/portfolio/summary"))
        return {
          totalVND: 100_000_000,
          byCurrency: [
            { currency: "VND", amount: 99_000_000, amountVND: 99_000_000 },
            { currency: "USD", amount: 1000, rate: 25985, amountVND: 25_985_000 },
          ],
          unpriced: [],
          warnings: [{ itemId: 7, itemName: "Khoản lạ", storedCurrency: "Khác", usedCurrency: "USD", reason: "x" }],
          meta: { valuationBasis: "net_invested", valuationBasisLabel: "Theo vốn đã bỏ vào (giá vốn ròng = tiền đã đưa vào trừ tiền đã rút ra), chưa theo giá thị trường." },
          disclaimer: "",
        };
      return [];
    });
    render(<Dashboard userId="00000000-0000-0000-0000-000000000001" />);
    const basis = await screen.findByTestId("total-basis");
    expect(basis.textContent).toContain("vốn đã bỏ vào");
    expect(basis.textContent).toContain("chưa theo giá thị trường");
    expect(basis.textContent).not.toContain("revaluation");
    const warn = await screen.findByTestId("currency-warnings");
    // breakdown USD ghi đơn vị USD, không gắn ₫
    expect(warn.textContent).toContain("Khoản lạ");
    expect(warn.textContent).toContain("Khoản lạ");
    const bd = screen.getByTestId("currency-breakdown").textContent ?? "";
    expect(bd).toContain("USD: 1.000 USD");
    expect(bd).not.toMatch(/USD: 1\.000[^U]*₫ ×/);
  });

  it("hiển thị nhãn 'chưa định giá tự động' khi latestPrice=null (fallback tx)", async () => {
    mockFetch((url) => {
      if (url.endsWith("/api/asset-classes")) return CLASSES;
      if (url.includes("/api/asset-groups")) return GROUPS;
      if (url.includes("/api/asset-items/1/transactions")) return [tx(1, "buy", "1", "1000000")];
      if (url.includes("/api/asset-items")) return [ITEMS[0]];
      return [];
    });

    render(<Dashboard userId="00000000-0000-0000-0000-000000000001" />);
    await waitFor(() => expect(screen.getAllByText(/chưa định giá tự động/i).length).toBeGreaterThan(0));
  });

  // B2-N08 test mới: latestPrice có → Dashboard dùng latestPrice * qty thay vì giá từ tx.
  it("dùng latestPrice để tính giá trị khi có snapshot (qty * latestPrice)", async () => {
    // 1 item gold: buy 2 chỉ, latestPrice = 90 000 000/chỉ → giá trị = 180 000 000.
    const gold = makeItem({
      id: 3, classId: 2, name: "Vàng SJC 2 chỉ",
      assetClassCode: "gold", assetClassName: "Vàng",
      latestPrice: "90000000",
    });
    mockFetch((url) => {
      if (url.endsWith("/api/asset-classes")) return CLASSES;
      if (url.includes("/api/asset-groups")) return GROUPS;
      if (url.includes("/api/asset-items/3/transactions")) return [tx(3, "buy", "2", "85000000")];
      if (url.includes("/api/asset-items")) return [gold];
      return [];
    });

    render(<Dashboard userId="00000000-0000-0000-0000-000000000001" />);
    // Giá trị = qty held (2) * latestPrice (90M) = 180M, không phải giá buy (170M).
    await waitFor(() => expect(screen.getAllByText(/180[.,0-9 ]*₫/).length).toBeGreaterThan(0));
    // 100% vì 1 item.
    expect(screen.getAllByText(/100[.,]0%/).length).toBeGreaterThanOrEqual(1);
  });

  // B2-N08 test mới: latestPrice=null → fallback giá từ transactions đúng.
  it("fallback giá từ transactions khi latestPrice=null", async () => {
    // 1 item cash: buy 1 qty @ 50M, latestPrice = null → giá trị = 50M.
    const cash = makeItem({
      id: 4, classId: 1, name: "Sổ tiết kiệm VCB",
      assetClassCode: "cash", assetClassName: "Tiền mặt",
      latestPrice: null,
    });
    mockFetch((url) => {
      if (url.endsWith("/api/asset-classes")) return CLASSES;
      if (url.includes("/api/asset-groups")) return GROUPS;
      if (url.includes("/api/asset-items/4/transactions")) return [tx(4, "buy", "1", "50000000")];
      if (url.includes("/api/asset-items")) return [cash];
      return [];
    });

    render(<Dashboard userId="00000000-0000-0000-0000-000000000001" />);
    // Fallback: 1 * 50M = 50M.
    await waitFor(() => expect(screen.getAllByText(/50[.,0-9 ]*₫/).length).toBeGreaterThan(0));
    // Có nhãn chưa định giá tự động.
    expect(screen.getAllByText(/chưa định giá tự động/i).length).toBeGreaterThan(0);
  });
});

// ── B2-N14: card GRI hiện tại + dải màu ngưỡng R16 (contract GET /api/gri/current) ──
describe("Dashboard — card GRI (B2-N14)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    cleanup();
  });

  function mockWithGri(griBody: unknown) {
    mockFetch((url) => {
      if (url.includes("/api/gri/current")) return griBody;
      if (url.endsWith("/api/asset-classes")) return CLASSES;
      if (url.includes("/api/asset-groups")) return GROUPS;
      // Đặt transactions TRƯỚC generic items (URL chứa "/api/asset-items/…/transactions").
      if (url.includes("/api/asset-items/1/transactions")) return [tx(1, "buy", "1", "50000000")];
      if (url.includes("/api/asset-items/2/transactions")) return [tx(2, "buy", "1", "50000000")];
      if (url.includes("/api/asset-items")) return ITEMS;
      if (url.includes("/api/portfolio/summary"))
        return { totalVND: 100_000_000, byCurrency: [{ currency: "VND", amount: 100_000_000, amountVND: 100_000_000 }], unpriced: [], disclaimer: "" };
      return [];
    });
  }

  it("gri=38 (vùng 26–51) → card hiện 38.0 + nhãn vàng 'Cảnh giác' (band shared plan 4.2)", async () => {
    mockWithGri({ gri: 38, ts: "2026-11-01T06:00:00Z" });
    render(<Dashboard userId="00000000-0000-0000-0000-000000000001" />);
    const card = await waitFor(() => screen.getByTestId("gri-card"));
    await waitFor(() => expect(card.textContent).toContain("38.0"));
    const badge = card.querySelector("span.rounded");
    expect(badge?.textContent).toContain("Cảnh giác");
    // si-ui-4: band TRUNG TINH (một nguồn apps/web/src/gri-band.ts) — không còn
    // text-amber-300; nhãn chữ "Cảnh giác" mới là thông tin chính.
    expect(badge?.className).toContain("text-ink");
    expect(card.textContent).toContain("Ngưỡng R16");
  });

  it("gri=76 (>51) → nhãn đỏ 'Nguy cơ cao'; gri=12 (<26) → xanh 'An toàn' (band shared)", async () => {
    mockWithGri({ gri: 76 });
    const { unmount } = render(<Dashboard userId="00000000-0000-0000-0000-000000000001" />);
    const card = await waitFor(() => screen.getByTestId("gri-card"));
    await waitFor(() => expect(card.textContent).toContain("76.0"));
    // si-ui-4: band cao dùng token caution (amber), không dùng đỏ.
    expect(card.querySelector("span.rounded")?.className).toContain("text-caution");
    unmount();

    mockWithGri({ gri: 12 });
    render(<Dashboard userId="00000000-0000-0000-0000-000000000001" />);
    const card2 = await waitFor(() => screen.getByTestId("gri-card"));
    await waitFor(() => expect(card2.textContent).toContain("12.0"));
    // si-ui-4: band thấp dùng màu trung tính (ink), không dùng xanh lá.
    expect(card2.querySelector("span.rounded")?.className).toContain("text-ink");
  });

  it("gri null → graceful 'Chưa có dữ liệu GRI', không crash, phần còn lại vẫn render", async () => {
    mockWithGri({ gri: null, ts: null });
    render(<Dashboard userId="00000000-0000-0000-0000-000000000001" />);
    await waitFor(() => expect(screen.getByText(/Chưa có dữ liệu GRI/i)).toBeTruthy());
    // Phần còn lại của Dashboard vẫn hoạt động (tổng 100M từ fallback buy).
    await waitFor(() => expect(screen.getAllByText(/100[.,0-9 ]*₫/).length).toBeGreaterThan(0));
    // Không có badge nhãn rủi ro khi null.
    expect(screen.queryByText(/Nguy cơ cao/)).toBeNull();
  });

  it("endpoint trả shape lồng {current:{gri,ts}} → vẫn normalize đúng", async () => {
    mockWithGri({ current: { gri: 51, ts: "2026-11-01T05:30:00Z" } });
    render(<Dashboard userId="00000000-0000-0000-0000-000000000001" />);
    const card = await waitFor(() => screen.getByTestId("gri-card"));
    await waitFor(() => expect(card.textContent).toContain("51.0"));
    // B3-N45 L4: 51 rơi band NGUY CƠ CAO [51,76) theo plan 4.2 — biên cũ
    // lệch (E5: Dashboard coi ≤51 là vàng) đã hết nhờ một nguồn griBand.
    // si-ui-4: band "Nguy cơ cao" dùng token caution, không dùng cam.
    expect(card.querySelector("span.rounded")?.className).toContain("text-caution");
    expect(card.textContent).toContain("Nguy cơ cao");
    expect(card.textContent).toContain("cập nhật");
  });

  // ── B3-N18 (G4): Quỹ dự phòng 6 tháng — ring + tooltip ──
  it("G4: đủ ≥6 tháng → ring xanh; thiếu <3 tháng → đỏ + tooltip cách tính", async () => {
    const { emergencyFundMonths, fundRingClass } = await import("./Dashboard");

    // Helper logic: 120M thanh khoản / 10M chi TB = 12 tháng → đủ
    expect(emergencyFundMonths(10_000_000, 120_000_000)).toBeCloseTo(12);
    expect(fundRingClass(12).label).toContain("Đủ nguyên tắc 6 tháng");
    // si-ui-4: vòng quỹ dự phòng TRUNG TÍNH — mức độ nói bằng nhãn chữ +
    // độ đậm, không xanh/đỏ.
    expect(fundRingClass(12).ring).not.toMatch(/emerald|rose|red/);

    // 20M / 10M = 2 tháng → thiếu
    expect(emergencyFundMonths(10_000_000, 20_000_000)).toBeCloseTo(2);
    expect(fundRingClass(2).label).toContain("Thiếu");
    expect(fundRingClass(2).ring).not.toMatch(/emerald|rose|red/);
  });

  it("G4: UI ring hiển thị số tháng + màu theo số dư cash vs chi withdraw/fee", async () => {
    // Item cash giá trị 60M (buy 60M); tx withdraw 3M/tháng trong 3 tháng qua
    // → chi TB 3M → 60M/3M = 20 tháng → xanh (≥6). Withdraw date mặc định
    // helper tx() là 2026-10-01 — nằm trong 90 ngày cutoff.
    mockFetch((url) => {
      if (url.endsWith("/api/asset-classes")) return CLASSES;
      if (url.includes("/api/asset-groups")) return GROUPS;
      if (url.includes("/api/asset-items/1/transactions"))
        return [tx(1, "buy", "1", "60000000"), tx(1, "withdraw", "1", "3000000")];
      if (url.includes("/api/asset-items")) return [ITEMS[0]];
      return [];
    });

    render(<Dashboard userId="00000000-0000-0000-0000-000000000001" />);
    await waitFor(() => {
      expect(screen.getByTestId("fund-ring")).toBeTruthy();
    });
    // Ring SVG render
    expect(screen.getByTestId("fund-ring-svg")).toBeTruthy();
    // Tooltip minh bạch cách tính
    expect(screen.getByTestId("fund-tooltip").textContent).toMatch(/số dư thanh khoản/i);
  });

  it("B3-N37: section so lãi suất tiết kiệm — bảng + best highlight + disclaimer, KHÔNG chữ khuyến nghị", async () => {
    mockFetch((url) => {
      if (url.endsWith("/api/asset-classes")) return CLASSES;
      if (url.includes("/api/asset-groups")) return GROUPS;
      if (url.includes("/api/asset-items/1/transactions")) return [tx(1, "buy", "1", "50000000")];
      if (url.includes("/api/asset-items")) return [ITEMS[0]];
      if (url.includes("/api/portfolio/summary"))
        return { totalVND: 50_000_000, byCurrency: [{ currency: "VND", amount: 50_000_000, amountVND: 50_000_000 }], unpriced: [], disclaimer: "" };
      if (url.includes("/api/savings-compare"))
        return {
          holdings: [{ name: "Sổ tiết kiệm VCB", amount: 50_000_000, estInterest12m: 2_900_000 }],
          best: { bank: "VPBank", term: "12m", rate: 5.8 },
          table: [
            { bank: "Vietcombank", term3m: 3.4, term6m: 4.2, term12m: 5.0 },
            { bank: "VPBank", term3m: 4.0, term6m: 4.8, term12m: 5.8 },
          ],
          updatedAt: "2026-11-14",
          source: "Công khai trang ngân hàng (tham khảo) — cập nhật tay, không scrape tự động.",
          disclaimer: "Lãi suất tham khảo có thể lỗi thời — đối chiếu trang ngân hàng chính thức.",
        };
      return [];
    });

    render(<Dashboard userId="00000000-0000-0000-0000-000000000001" />);
    await waitFor(() => {
      expect(screen.getByTestId("savings-compare")).toBeTruthy();
    });
    // bảng so + holdings + ước tính lãi 1 năm
    expect(screen.getByText("Lãi suất sổ tiết kiệm của bạn so thị trường")).toBeTruthy();
    // tên trùng item cash fixture (cùng "Sổ tiết kiệm VCB") — khẳng định ≥1
    expect(screen.getAllByText("Sổ tiết kiệm VCB").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/~lãi 1 năm @ 5.8%/)).toBeTruthy();
    // disclaimer lỗi thời hiển thị
    expect(screen.getByTestId("savings-disclaimer").textContent).toMatch(/lỗi thời/);
    // KHÔNG khuyến nghị chuyển ngân hàng — chỉ thông tin
    expect(screen.getByTestId("savings-disclaimer").textContent).not.toMatch(/nên chuyển|hãy chuyển|đề nghị chuyển/);
    // gọi đúng endpoint với userId scope
    const fn = (globalThis.fetch as unknown as ReturnType<typeof vi.fn>);
    const savingsCall = fn.mock.calls.find((c) => String(c[0]).includes("/api/savings-compare"));
    expect(String(savingsCall?.[0])).toContain("userId=00000000-0000-0000-0000-000000000001");
  });

  it("B3-N38: section nhắc định giá — overdue amber + modal ghi revaluation POST đúng body", async () => {
    mockFetch((url, init) => {
      if (url.endsWith("/api/asset-classes")) return CLASSES;
      if (url.includes("/api/asset-groups")) return GROUPS;
      if (url.includes("/api/asset-items/1/transactions")) return [tx(1, "buy", "1", "50000000")];
      if (url.includes("/api/asset-items")) return [ITEMS[0]];
      if (url.includes("/api/portfolio/summary"))
        return { totalVND: 50_000_000, byCurrency: [], unpriced: [], disclaimer: "" };
      if (url.includes("/api/savings-compare"))
        return { holdings: [], best: { bank: "VPBank", term: "12m", rate: 5.8 }, table: [], updatedAt: "2026-11-14", source: "", disclaimer: "" };
      // POST revaluation → trả tx mới
      if (url.includes("/transactions") && init?.method === "POST")
        return { id: 999, itemId: 1, type: "revaluation", qty: "1", price: "70000000", date: "2026-11-14", note: "" };
      if (url.includes("/api/valuation-reminders"))
        return {
          reminders: [
            { itemId: 1, name: "Căn hộ Q7", lastValuedAt: "2026-01-01", daysSince: 320, overdue: true },
            { itemId: 2, name: "Vàng để bàn", lastValuedAt: "2026-11-04", daysSince: 10, overdue: false },
          ],
          cycleDays: 180,
          disclaimer: "Nhắc định giá chỉ mang tính tham khảo — KHÔNG phải khuyến nghị đầu tư.",
        };
      return [];
    });

    render(<Dashboard userId="00000000-0000-0000-0000-000000000001" />);
    await waitFor(() => {
      expect(screen.getByTestId("valuation-reminders")).toBeTruthy();
    });
    // overdue amber + non-overdue hiện, disclaimer in-app
    expect(screen.getByTestId("reminder-1").textContent).toMatch(/quá 320 ngày/);
    expect(screen.getByTestId("reminder-2").textContent).toMatch(/10 ngày trước/);
    expect(screen.getByTestId("reminders-disclaimer").textContent).toMatch(/KHÔNG gửi email/);

    // mở modal + ghi revaluation
    fireEvent.click(screen.getAllByText("Định giá lại")[0]!);
    expect(screen.getByTestId("reval-modal")).toBeTruthy();
    fireEvent.change(screen.getByTestId("reval-price-input"), { target: { value: "70000000" } });
    fireEvent.click(screen.getByTestId("reval-submit"));
    await waitFor(() => {
      expect(screen.queryByTestId("reval-modal")).toBeNull();
    });
    // POST body type=revaluation qty=1 price đúng + đúng item
    const fn = (globalThis.fetch as unknown as ReturnType<typeof vi.fn>);
    const post = fn.mock.calls.find(
      (c) => String(c[0]).includes("/transactions") && c[1]?.method === "POST",
    );
    expect(String(post?.[0])).toContain("/api/asset-items/1/transactions");
    const body = JSON.parse(String(post?.[1]?.body)) as { type: string; qty: string; price: string };
    expect(body.type).toBe("revaluation");
    expect(body.qty).toBe("1");
    expect(body.price).toBe("70000000");
  });

  it("B3-N38: không có manual item → section rỗng thông báo, không crash", async () => {
    mockFetch((url) => {
      if (url.endsWith("/api/asset-classes")) return CLASSES;
      if (url.includes("/api/asset-groups")) return GROUPS;
      if (url.includes("/api/asset-items/1/transactions")) return [tx(1, "buy", "1", "50000000")];
      if (url.includes("/api/asset-items")) return [ITEMS[0]];
      if (url.includes("/api/portfolio/summary"))
        return { totalVND: 50_000_000, byCurrency: [], unpriced: [], disclaimer: "" };
      if (url.includes("/api/valuation-reminders"))
        return { reminders: [], cycleDays: 180, disclaimer: "x" };
      return [];
    });

    render(<Dashboard userId="00000000-0000-0000-0000-000000000001" />);
    await waitFor(() => {
      expect(screen.getByTestId("valuation-reminders")).toBeTruthy();
    });
    expect(screen.getByText(/Không có tài sản định giá tay nào/)).toBeTruthy();
  });

  it("B3-N41: card Tổng hợp tuần — render từ POST route mỏng + collapse + disclaimer", async () => {
    mockFetch((url, init) => {
      if (url.endsWith("/api/asset-classes")) return CLASSES;
      if (url.includes("/api/asset-groups")) return GROUPS;
      if (url.includes("/api/asset-items/1/transactions")) return [tx(1, "buy", "1", "50000000")];
      if (url.includes("/api/asset-items")) return [ITEMS[0]];
      if (url.includes("/api/portfolio/summary"))
        return { totalVND: 50_000_000, byCurrency: [{ currency: "VND", amount: 50_000_000, amountVND: 50_000_000 }], unpriced: [], disclaimer: "" };
      if (url.includes("/api/weekly-digest") && init?.method === "POST")
        return {
          weekOf: "2026-11-16",
          sections: [
            { title: "Danh mục", lines: ["Tổng giá trị quy đổi VND: 50.000.000 ₫"] },
            { title: "GRI hiện tại", lines: ["GRI 33.4 (phiên 2026-11-17) — band Cảnh giác."] },
          ],
          disclaimer: "Tổng hợp thông tin — KHÔNG phải khuyến nghị đầu tư.",
        };
      return [];
    });

    render(<Dashboard userId="00000000-0000-0000-0000-000000000001" />);
    await waitFor(() => {
      expect(screen.getByTestId("weekly-digest")).toBeTruthy();
    });
    // chưa mở → body ẩn; mở rộng → sections hiện
    expect(screen.queryByTestId("digest-body")).toBeNull();
    fireEvent.click(screen.getByTestId("digest-toggle"));
    expect(screen.getByTestId("digest-body")).toBeTruthy();
    expect(screen.getByTestId("digest-body").textContent).toContain("50.000.000");
    expect(screen.getByTestId("digest-body").textContent).toContain("GRI 33.4");
    expect(screen.getByTestId("digest-disclaimer").textContent).toContain(
      "KHÔNG phải khuyến nghị đầu tư",
    );
    // POST body mang theo summary + gri đã fetch
    const fn = (globalThis.fetch as unknown as ReturnType<typeof vi.fn>);
    const post = fn.mock.calls.find(
      (c) => String(c[0]).includes("/api/weekly-digest") && c[1]?.method === "POST",
    );
    const body = JSON.parse(String(post?.[1]?.body)) as { portfolioSummary: { totalVND: number } | null };
    expect(body.portfolioSummary?.totalVND).toBe(50_000_000);
  });

  it("B3-N43: nhãn độ tươi GRI — stale=true hiện 'dữ liệu cũ N phiên — trụ'; stale bỏ qua khi không có", async () => {
    mockFetch((url) => {
      if (url.endsWith("/api/asset-classes")) return CLASSES;
      if (url.includes("/api/asset-groups")) return GROUPS;
      if (url.includes("/api/asset-items/1/transactions")) return [tx(1, "buy", "1", "50000000")];
      if (url.includes("/api/asset-items")) return [ITEMS[0]];
      if (url.includes("/api/portfolio/summary"))
        return { totalVND: 50_000_000, byCurrency: [], unpriced: [], disclaimer: "" };
      if (url.includes("/api/gri/current"))
        return {
          gri: 33.4,
          ts: "2026-11-17T08:30:00.000Z",
          date: "2026-11-10",
          stale: true,
          staleDays: 6,
          stalePillars: ["gri", "macro"],
        };
      return [];
    });

    render(<Dashboard userId="00000000-0000-0000-0000-000000000001" />);
    await waitFor(() => {
      expect(screen.getByTestId("gri-stale-label")).toBeTruthy();
    });
    const label = screen.getByTestId("gri-stale-label").textContent!;
    expect(label).toContain("dữ liệu cũ 6 phiên");
    expect(label).toContain("gri, macro");

    // không stale → nhãn không render
    cleanup();
    mockFetch((url) => {
      if (url.endsWith("/api/asset-classes")) return CLASSES;
      if (url.includes("/api/asset-groups")) return GROUPS;
      if (url.includes("/api/asset-items/1/transactions")) return [tx(1, "buy", "1", "50000000")];
      if (url.includes("/api/asset-items")) return [ITEMS[0]];
      if (url.includes("/api/gri/current")) return { gri: 33.4, ts: "x" };
      return [];
    });
    render(<Dashboard userId="00000000-0000-0000-0000-000000000001" />);
    await waitFor(() => {
      expect(screen.getAllByText(/33[.,]4/).length).toBeGreaterThan(0);
    });
    expect(screen.queryByTestId("gri-stale-label")).toBeNull();
  });
});



// si-market-valuation: thẻ tổng hiển thị giá trị ước tính + vốn + căn cứ; làm mới giá cập nhật số.
describe("Dashboard — định giá thị trường (si-market-valuation)", () => {
  afterEach(() => vi.unstubAllGlobals());

  const market = (total: number, staleCount: number) => ({
    totalVND: total,
    netInvestedVND: 100_000_000,
    diffVND: total - 100_000_000,
    staleCount,
    byBasis: {
      price_snapshot: { count: 1, valueVND: total - 50_000_000 },
      revaluation: { count: 0, valueVND: 0 },
      net_invested: { count: 1, valueVND: 50_000_000 },
    },
    label: "Giá trị ước tính … — tham khảo, không phải tư vấn đầu tư.",
  });

  it("hiện giá trị ước tính, vốn đã bỏ vào, chênh lệch, căn cứ, cảnh báo cũ; bấm làm mới → POST + cập nhật", async () => {
    const fn = mockFetch((url, init) => {
      if (url.endsWith("/api/asset-classes")) return CLASSES;
      if (url.includes("/api/asset-groups")) return GROUPS;
      if (url.includes("/api/asset-items/1/transactions")) return [tx(1, "buy", "1", "50000000")];
      if (url.includes("/api/asset-items/2/transactions")) return [tx(2, "buy", "1", "50000000")];
      if (url.includes("/api/asset-items")) return ITEMS;
      if (url.includes("/api/portfolio/refresh-prices") && init?.method === "POST")
        return { refreshed: [{ symbol: "AAA" }], failed: [{ symbol: "ZZZ", error: "x" }], market: market(140_000_000, 0) };
      if (url.includes("/api/portfolio/summary"))
        return {
          totalVND: 100_000_000,
          byCurrency: [{ currency: "VND", amount: 100_000_000, amountVND: 100_000_000 }],
          unpriced: [],
          market: market(120_000_000, 1),
          meta: { valuationBasis: "net_invested", valuationBasisLabel: "Theo vốn đã bỏ vào, chưa theo giá thị trường." },
          disclaimer: "",
        };
      return [];
    });
    render(<Dashboard userId="00000000-0000-0000-0000-000000000001" />);
    const box = await screen.findByTestId("market-valuation");
    expect(screen.getByTestId("total-value").textContent).toMatch(/120[.,]000[.,]000/);
    expect(box.textContent).toMatch(/Vốn đã bỏ vào: 100[.,]000[.,]000/);
    expect(screen.getByTestId("market-diff").textContent).toMatch(/^\+20[.,]000[.,]000/);
    expect(screen.getByTestId("market-basis").textContent).toContain("1 khoản theo giá thị trường");
    expect(screen.getByTestId("market-stale").textContent).toContain("1 khoản");
    expect(box.textContent).toContain("không phải tư vấn đầu tư");
    expect(box.textContent).not.toMatch(/\b(mua|bán|nên|khuyến nghị)\b/i);

    fireEvent.click(screen.getByTestId("refresh-prices"));
    await waitFor(() => expect(screen.getByTestId("total-value").textContent).toMatch(/140[.,]000[.,]000/));
    expect(screen.queryByTestId("market-stale")).toBeNull();
    expect(screen.getByTestId("refresh-note").textContent).toContain("ZZZ");
    const post = fn.mock.calls.find((c) => String(c[0]).includes("refresh-prices"));
    expect(post?.[1]?.method).toBe("POST");
  });
});
