/**
 * B3-N42 — F4: Notification center IN-APP — component THUẦN web.
 *
 * Gom thông báo từ data đã fetch sẵn (props) — logic gom ở
 * `notification/buildNotifications.ts` (tách ở si-ui-4 để file gọn).
 * Badge số chưa đọc + panel danh sách; "Đánh dấu đã đọc" ghi localStorage
 * per-user (key `si_notif_read_<userId>`).
 *
 * KHÔNG bảng DB, KHÔNG API mới, KHÔNG email/push — đúng luật Bộ F.
 */

import { useCallback, useEffect, useState } from "react";
import { Button } from "./ui";
import { buildNotifications, notifReadKey } from "./notification/buildNotifications";

export type { NotificationItem } from "./notification/buildNotifications";
export { buildNotifications, notifReadKey, REBALANCE_QUARTER_WINDOW_DAYS } from "./notification/buildNotifications";

export interface NotificationCenterProps {
  userId: string;
  /** Legacy (B3-N42) — KHÔNG còn dùng để sinh thông báo: L5 chuông sự kiện
   * đọc từ griHistory. Giữ cho call-site cũ không vỡ type. */
  griValue?: number | null;
  griDate?: string | null;
  /** B3-N45 L5: lịch sử GRI (từ /api/gri/history có sẵn) — chuông sự kiện
   * cần phiên trước; không truyền → không sinh GRI item (không nhiễu). */
  griHistory?: Array<{ date: string; gri: number }>;
  /** B3-N45: nhãn độ tươi B3-N43 — stale → item "dữ liệu cũ N phiên" */
  griStale?: { stale?: boolean; staleDays?: number; stalePillars?: string[] };
  reminders: Array<{ itemId: number; name: string; daysSince: number | null; overdue: boolean }>;
  digestWeekOf: string | null;
  /** So tài sản với phân bổ đã chọn (/api/my-allocation/gap) — null/thiếu: chưa có hồ sơ → không nhắc */
  allocationGap?: {
    state: string;
    flaggedCount: number;
    threshold: number;
    layers: Array<{ label: string; flagged: boolean; gapPoints: number }>;
  } | null;
  /** Ngày hiện tại (test truyền cố định) */
  today?: Date;
  /** K4 — sự kiện mã theo dõi (/api/watchlist) */
  watchEvents?: Array<{ id: string; symbol: string; kind: "gia" | "tin"; text: string }>;
}

function readStoredIds(userId: string): string[] {
  try {
    const raw = window.localStorage.getItem(notifReadKey(userId));
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

export default function NotificationCenter({
  userId,
  griHistory,
  griStale,
  reminders,
  digestWeekOf,
  allocationGap,
  today,
  watchEvents,
}: NotificationCenterProps) {
  const items = buildNotifications({
    griHistory,
    griStale,
    reminders,
    digestWeekOf,
    allocationGap,
    today,
    watchEvents,
  });
  const [open, setOpen] = useState(false);
  const [readIds, setReadIds] = useState<string[]>(() => readStoredIds(userId));

  // đổi user → đọc lại key riêng của user đó
  useEffect(() => {
    setReadIds(readStoredIds(userId));
  }, [userId]);

  const unread = items.filter((i) => !readIds.includes(i.id));

  // Bấm một thông báo → đánh dấu đã đọc, đóng bảng, đi tới trang chứa nội dung liên quan (hash route)
  const openItem = useCallback(
    (n: { id: string; href: string }) => {
      setReadIds((prev) => {
        const next = prev.includes(n.id) ? prev : [...prev, n.id];
        try {
          window.localStorage.setItem(notifReadKey(userId), JSON.stringify(next));
        } catch {
          // localStorage đầy/tắt → vẫn đánh dấu trong phiên này
        }
        return next;
      });
      setOpen(false);
    },
    [userId],
  );

  const markAllRead = useCallback(() => {
    const all = items.map((i) => i.id);
    setReadIds(all);
    try {
      window.localStorage.setItem(notifReadKey(userId), JSON.stringify(all));
    } catch {
      // localStorage đầy/tắt → vẫn đánh dấu trong phiên này
    }
  }, [items, userId]);

  return (
    <div className="relative" data-testid="notification-center">
      <button
        type="button"
        className="relative rounded-control border border-line-strong bg-raised px-3 py-1.5 text-sm text-ink hover:bg-raised-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        onClick={() => setOpen((o) => !o)}
        data-testid="notif-toggle"
        aria-label="Thông báo"
        aria-expanded={open}
      >
        <span aria-hidden="true">🔔</span>
        <span className="hidden sm:inline">Thông báo</span>
        {unread.length > 0 ? (
          <span
            className="absolute -right-1 -top-1 rounded-full bg-accent-solid px-1.5 text-xs font-bold text-on-accent"
            data-testid="notif-badge"
          >
            {unread.length}
          </span>
        ) : null}
      </button>
      {open ? (
        <div
          className="absolute right-0 z-40 mt-2 w-80 rounded-panel border border-line bg-panel p-3 shadow-xl"
          data-testid="notif-panel"
        >
          {items.length === 0 ? (
            <p className="text-sm text-ink-muted" data-testid="notif-empty">
              Không có thông báo mới.
            </p>
          ) : (
            <>
              <ul className="space-y-2" data-testid="notif-list">
                {items.map((n) => (
                  <li
                    key={n.id}
                    className={`rounded-control px-2 py-1.5 text-sm ${
                      readIds.includes(n.id) ? "bg-canvas text-ink-subtle" : "bg-canvas text-ink"
                    }`}
                    data-testid={`notif-item-${n.id}`}
                  >
                    <a
                      href={n.href}
                      onClick={() => openItem(n)}
                      className="block rounded-control focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                      data-testid={`notif-link-${n.id}`}
                    >
                      <p className="font-medium">{n.title}</p>
                      <p className="text-xs text-ink-muted">{n.detail}</p>
                      <p className="mt-0.5 text-xs text-accent">Xem chi tiết →</p>
                    </a>
                  </li>
                ))}
              </ul>
              <Button
                variant="secondary"
                size="sm"
                className="mt-2 w-full"
                onClick={markAllRead}
                data-testid="notif-mark-read"
              >
                Đánh dấu đã đọc tất cả
              </Button>
            </>
          )}
          <p className="mt-2 text-[10px] text-ink-subtle">
            Thông báo in-app — KHÔNG gửi email/push.
          </p>
        </div>
      ) : null}
    </div>
  );
}
