// @vitest-environment jsdom
// Test NotificationCenter (B3-N42 — F4): badge từ data + đã-đọc localStorage
// per-user + panel render + rỗng graceful.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import NotificationCenter, { notifReadKey } from "./NotificationCenter";

const USER_A = "00000000-0000-0000-0000-000000000001";
const USER_B = "00000000-0000-0000-0000-000000000002";

const FULL_PROPS = {
  userId: USER_A,
  griValue: 60.2,
  griDate: "2026-11-17",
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
  it("AC1: badge đếm đúng từ data — GRI ≥26 + overdue reminders + digest (non-overdue không tính)", () => {
    render(<NotificationCenter {...FULL_PROPS} />);
    // 1 GRI + 1 reminder overdue (item 2 non-overdue bị loại) + 1 digest = 3
    expect(screen.getByTestId("notif-badge").textContent).toBe("3");
  });

  it("GRI dưới ngưỡng 26 + không overdue + không digest → badge ẩn (rỗng graceful)", () => {
    render(
      <NotificationCenter
        userId={USER_A}
        griValue={10}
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
    expect(idsA).toHaveLength(3);
    expect(idsA.some((i) => i.startsWith("gri-"))).toBe(true);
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
    // user B mount → vẫn thấy badge 3 (dữ liệu riêng)
    render(<NotificationCenter {...FULL_PROPS} userId={USER_B} />);
    expect(screen.getByTestId("notif-badge").textContent).toBe("3");
  });

  it("panel render đủ items đúng nội dung + đã-đọc mờ đi", () => {
    render(<NotificationCenter {...FULL_PROPS} />);
    fireEvent.click(screen.getByTestId("notif-toggle"));
    expect(screen.getByTestId("notif-list").textContent).toContain("GRI 60.2");
    expect(screen.getByTestId("notif-list").textContent).toContain("mức cảnh báo vàng");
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
    expect(screen.getByTestId("notif-list").children.length).toBe(3);
  });

  it("localStorage hỏng (JSON sai) → graceful rỗng, không crash", () => {
    window.localStorage.setItem(notifReadKey(USER_A), "{không-phải-json");
    render(<NotificationCenter {...FULL_PROPS} />);
    // fallback [] → badge vẫn hiện 3 (không crash khi đọc hỏng)
    expect(screen.getByTestId("notif-badge").textContent).toBe("3");
  });
});
