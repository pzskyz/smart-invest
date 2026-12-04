// @vitest-environment jsdom
// Test NotificationCenter (B3-N42 — F4): badge từ data + đã-đọc localStorage
// per-user + panel render + rỗng graceful.
// B3-N45 L5: chuông GRI THEO SỰ KIỆN (griEventAlerts) — đứng yên band → 0;
// Δ≥10 → có; vượt band → id gri-<bandId>-<ngày>; stale (B3-N43) → item riêng.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import NotificationCenter, { buildNotifications, notifReadKey } from "./NotificationCenter";

const USER_A = "00000000-0000-0000-0000-000000000001";
const USER_B = "00000000-0000-0000-0000-000000000002";

// History có SỰ KIỆN ở phiên mới nhất: 58 (Cảnh giác) → 60.2 (Nguy cơ cao)
// = vượt lên band → 1 GRI item id gri-nguy_co_cao-2026-11-17
const FULL_PROPS = {
  userId: USER_A,
  griValue: 60.2,
  griDate: "2026-11-17",
  // 45 (Cảnh giác) → 60.2 (Nguy cơ cao): band_up event id gri-nguy_co_cao-2026-11-17
  griHistory: [
    { date: "2026-11-16", gri: 45 },
    { date: "2026-11-17", gri: 60.2 },
  ],
  reminders: [
    { itemId: 1, name: "Căn hộ Q7", daysSince: 320, overdue: true },
    { itemId: 2, name: "Vàng để bàn", daysSince: 10, overdue: false },
  ],
  digestWeekOf: "2026-11-16",
};

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("NotificationCenter (B3-N42 — F4)", () => {
  it("AC1: badge đếm đúng từ data — GRI sự kiện band_up + overdue reminder + digest (non-overdue không tính; đứng yên band không tính)", () => {
    render(<NotificationCenter {...FULL_PROPS} />);
    // 45→60.2: band_up + Δ15.2≥10 = 2 sự kiện GRI + 1 reminder overdue
    // (item 2 non-overdue bị loại) + 1 digest = 4 — TRẠNG THÁI GRI ≥26
    // liên tục KHÔNG còn tạo item (E6)
    expect(screen.getByTestId("notif-badge").textContent).toBe("4");
  });

  it("không history + không overdue + không digest → badge ẩn (rỗng graceful)", () => {
    render(
      <NotificationCenter
        userId={USER_A}
        reminders={[{ itemId: 2, name: "Vàng để bàn", daysSince: 10, overdue: false }]}
        digestWeekOf={null}
      />,
    );
    expect(screen.queryByTestId("notif-badge")).toBeNull();
    fireEvent.click(screen.getByTestId("notif-toggle"));
    expect(screen.getByTestId("notif-empty").textContent).toContain("Không có thông báo mới");
    expect(screen.queryByTestId("notif-mark-read")).toBeNull(); // rỗng không có nút đọc
  });

  it("AC2: đã-đọc ghi localStorage per-user — rerender badge 0; user khác vẫn thấy riêng", async () => {
    const { unmount } = render(<NotificationCenter {...FULL_PROPS} />);
    fireEvent.click(screen.getByTestId("notif-toggle"));
    fireEvent.click(screen.getByTestId("notif-mark-read"));
    // localStorage key đúng format per-user + đủ 3 id
    const rawA = window.localStorage.getItem(notifReadKey(USER_A));
    expect(rawA).not.toBeNull();
    const idsA = JSON.parse(rawA!) as string[];
    expect(idsA).toHaveLength(4);
    expect(idsA).toContain("gri-nguy_co_cao-2026-11-17"); // id THEO SỰ KIỆN
    expect(idsA).toContain("gri-d10-2026-11-17");
    expect(idsA.some((i) => i.startsWith("reminder-"))).toBe(true);
    expect(idsA.some((i) => i.startsWith("digest-"))).toBe(true);
    // user B KHÔNG bị ghi đè (per-user)
    expect(window.localStorage.getItem(notifReadKey(USER_B))).toBeNull();

    // mount lại user A → badge 0 (đã đọc nhớ qua localStorage)
    unmount();
    render(<NotificationCenter {...FULL_PROPS} />);
    await waitFor(() => {
      expect(screen.queryByTestId("notif-badge")).toBeNull();
    });
    // user B mount → vẫn thấy badge 4 (dữ liệu riêng per-user)
    render(<NotificationCenter {...FULL_PROPS} userId={USER_B} />);
    expect(screen.getByTestId("notif-badge").textContent).toBe("4");
  });

  it("panel render đủ items đúng nội dung + đã-đọc mờ đi", () => {
    render(<NotificationCenter {...FULL_PROPS} />);
    fireEvent.click(screen.getByTestId("notif-toggle"));
    expect(screen.getByTestId("notif-list").textContent).toContain("GRI vào band Nguy cơ cao");
    expect(screen.getByTestId("notif-list").textContent).toContain("vào band Nguy cơ cao");
    expect(screen.getByTestId("notif-list").textContent).toContain("Căn hộ Q7 quá hạn định giá");
    expect(screen.getByTestId("notif-list").textContent).toContain(
      "Tổng hợp tuần 2026-11-16 sẵn sàng",
    );
    // không có chữ khuyến nghị sản phẩm (deny-list nhẹ)
    const list = screen.getByTestId("notif-list").textContent!.toLowerCase();
    for (const w of ["nên mua", "nên bán", "khuyến nghị mua", "cổ phiếu", "quỹ mở"]) {
      expect(list).not.toContain(w);
    }
    // đánh dấu đọc → item đầu (GRI) vẫn hiển thị nhưng panel cho nút biến mất item? —
    // items vẫn đủ 3 (đã-đọc chỉ mờ + badge ẩn)
    fireEvent.click(screen.getByTestId("notif-mark-read"));
    expect(screen.getByTestId("notif-list").children.length).toBe(4);
  });

  it("localStorage hỏng (JSON sai) → graceful rỗng, không crash", () => {
    window.localStorage.setItem(notifReadKey(USER_A), "{không-phải-json");
    render(<NotificationCenter {...FULL_PROPS} />);
    // fallback [] → badge vẫn hiện 4 (không crash khi đọc hỏng)
    expect(screen.getByTestId("notif-badge").textContent).toBe("4");
  });
});

// ── B3-N45 L5 — chuông GRI THEO SỰ KIỆN (không theo trạng thái) ─────────
describe("NotificationCenter — chuông GRI theo sự kiện (B3-N45 L5)", () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it("AC2: GRI đứng yên 1 band 5 phiên (Δ nhỏ) → 0 GRI item (chỉ reminder+digest)", () => {
    render(
      <NotificationCenter
        {...FULL_PROPS}
        griHistory={[
          { date: "2026-11-10", gri: 60 },
          { date: "2026-11-11", gri: 60.3 },
          { date: "2026-11-12", gri: 60.1 },
          { date: "2026-11-13", gri: 60.5 },
          { date: "2026-11-17", gri: 60.2 },
        ]}
      />,
    );
    // 60→60.2 nằm nguyên band Nguy cơ cao, |Δ| <10 → KHÔNG GRI item mới
    expect(screen.queryByTestId("notif-item-gri-60")).toBeNull();
    // badge = reminder 1 + digest 1 = 2 (không + GRI)
    expect(screen.getByTestId("notif-badge").textContent).toBe("2");
    fireEvent.click(screen.getByTestId("notif-toggle"));
    expect(screen.getByTestId("notif-list").textContent).not.toContain("GRI vào band");
  });

  it("AC2: Δ≥10 so phiên trước → có GRI item; vượt LÊN band → id gri-<bandId>-<ngày>", () => {
    render(
      <NotificationCenter
        {...FULL_PROPS}
        griHistory={[
          { date: "2026-11-10", gri: 44 },
          { date: "2026-11-11", gri: 55.2 },
        ]}
      />,
    );
    fireEvent.click(screen.getByTestId("notif-toggle"));
    // 44 → 55.2: vừa vượt band (Cảnh giác → Nguy cơ cao) vừa Δ=11.2 ≥10
    expect(screen.getByTestId("notif-item-gri-nguy_co_cao-2026-11-11")).toBeTruthy();
    expect(screen.getByTestId("notif-item-gri-d10-2026-11-11")).toBeTruthy();
    const list = screen.getByTestId("notif-list").textContent!;
    expect(list).toContain("Nguy cơ cao");
    expect(list).toContain("biến động mạnh");
  });

  it("AC3: stale (B3-N43) → item 'Dữ liệu GRI cũ' với N phiên + trụ; không stale → không item", () => {
    render(
      <NotificationCenter
        {...FULL_PROPS}
        griStale={{ stale: true, staleDays: 6, stalePillars: ["macro", "market"] }}
      />,
    );
    fireEvent.click(screen.getByTestId("notif-toggle"));
    const staleItem = screen.getByTestId("notif-item-gri-stale");
    expect(staleItem.textContent).toContain("Dữ liệu GRI cũ");
    expect(staleItem.textContent).toContain("6 phiên");
    expect(staleItem.textContent).toContain("macro, market");

    // không stale → không item
    cleanup();
    window.localStorage.clear();
    render(<NotificationCenter {...FULL_PROPS} />);
    fireEvent.click(screen.getByTestId("notif-toggle"));
    expect(screen.queryByTestId("notif-item-gri-stale")).toBeNull();
  });

  it("AC2: history rỗng/ít hơn 2 phiên → không sinh GRI item (không nhiễu, không crash)", () => {
    render(
      <NotificationCenter
        {...FULL_PROPS}
        griHistory={[{ date: "2026-11-17", gri: 80 }]}
      />,
    );
    fireEvent.click(screen.getByTestId("notif-toggle"));
    // 1 phiên — không thể so sự kiện → 0 GRI items; vẫn có reminder+digest
    expect(screen.getByTestId("notif-list").children.length).toBe(2);
    expect(screen.getByTestId("notif-list").textContent).not.toContain("Khủng hoảng");
  });

  it("AC1: GRI item dùng nhãn griBand shared — panel không còn nhãn hardcode cũ (E5)", () => {
    render(<NotificationCenter {...FULL_PROPS} />);
    fireEvent.click(screen.getByTestId("notif-toggle"));
    const list = screen.getByTestId("notif-list").textContent!;
    // nhãn mới plan 4.2 xuất hiện
    expect(list).toContain("Nguy cơ cao");
    // nhãn cũ lệch biên không còn
    for (const old of ["cảnh báo vàng", "mức theo dõi", "cảnh báo đỏ", "rủi ro trung bình"]) {
      expect(list).not.toContain(old);
    }
  });
});

describe("nhắc cân bằng lại (03/12)", () => {
  const gap = (flagged: boolean) => ({
    state: "ok",
    flaggedCount: flagged ? 1 : 0,
    threshold: 5,
    layers: [
      { label: "cổ phiếu VN", flagged, gapPoints: flagged ? 7.25 : 0 },
      { label: "vàng", flagged: false, gapPoints: 0 },
    ],
  });
  const base = { reminders: [], digestWeekOf: null };
  it("lớp lệch dải → 1 thông báo có số; không lệch giữa quý → không có", () => {
    const mid = new Date("2026-12-03T00:00:00Z");
    const on = buildNotifications({ ...base, allocationGap: gap(true), today: mid }).filter((i) => i.kind === "rebalance");
    expect(on).toHaveLength(1);
    expect(on[0]!.detail).toContain("cổ phiếu VN lệch 7,3 điểm %");
    expect(buildNotifications({ ...base, allocationGap: gap(false), today: mid }).filter((i) => i.kind === "rebalance")).toHaveLength(0);
  });
  it("14 ngày đầu quý → nhắc xem lại theo quý (id theo quý); chưa có hồ sơ → không nhắc", () => {
    const q1 = new Date("2027-01-05T00:00:00Z");
    const items = buildNotifications({ ...base, allocationGap: gap(false), today: q1 });
    expect(items.map((i) => i.id)).toContain("rebalance-quarter-2027Q1");
    expect(buildNotifications({ ...base, allocationGap: null, today: q1 }).some((i) => i.kind === "rebalance")).toBe(false);
  });
});

describe("Thông báo bấm được → điều hướng tới nơi chứa nội dung liên quan (04/12)", () => {
  it("mỗi loại thông báo có href đúng trang; bấm → đánh dấu đã đọc + đóng bảng", () => {
    const items = buildNotifications({
      reminders: [{ itemId: 7, name: "Căn hộ", daysSince: 200, overdue: true }],
      digestWeekOf: "2026-12-01",
      griStale: { stale: true, staleDays: 4, stalePillars: ["Vĩ mô"] },
      allocationGap: { state: "ok", flaggedCount: 1, threshold: 5, layers: [{ label: "Vàng", flagged: true, gapPoints: 8 }] },
      today: new Date("2026-12-20T00:00:00Z"),
      watchEvents: [{ id: "w1", symbol: "FPT", kind: "tin", text: "tin mới" }],
    });
    const hrefOf = (kind: string) => items.filter((i) => i.kind === kind).map((i) => i.href);
    expect(hrefOf("watch")).toEqual(["#/stock/FPT"]);
    expect(hrefOf("rebalance")).toEqual(["#/my-allocation"]);
    expect(hrefOf("stale")).toEqual(["#/gri"]);
    expect(hrefOf("reminder")).toEqual(["#/dashboard"]);
    expect(hrefOf("digest")).toEqual(["#/dashboard"]);
    expect(items.every((i) => i.href.startsWith("#/"))).toBe(true);
  });

  it("bấm một thông báo: link có href, thông báo thành đã đọc, bảng đóng lại", () => {
    render(
      <NotificationCenter
        userId="u1"
        reminders={[]}
        digestWeekOf={null}
        watchEvents={[{ id: "w1", symbol: "FPT", kind: "tin", text: "tin mới" }]}
      />,
    );
    fireEvent.click(screen.getByTestId("notif-toggle"));
    const link = screen.getByTestId("notif-link-w1");
    expect(link.getAttribute("href")).toBe("#/stock/FPT");
    fireEvent.click(link);
    expect(screen.queryByTestId("notif-panel")).toBeNull();
    expect(JSON.parse(window.localStorage.getItem("si_notif_read_u1") ?? "[]")).toContain("w1");
  });
});
