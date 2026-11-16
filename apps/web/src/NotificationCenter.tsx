/**
 * B3-N42 — F4: Notification center IN-APP — component THUẦN web.
 *
 * Gom thông báo từ data Dashboard đã fetch sẵn (props): GRI vượt ngưỡng
 * "theo dõi" (≥26 — R16), valuation reminders overdue, weekly digest tuần
 * hiện có. Badge số chưa đọc + panel danh sách; "Đánh dấu đã đọc" ghi
 * localStorage per-user (key `si_notif_read_<userId>`).
 *
 * KHÔNG bảng DB, KHÔNG API mới, KHÔNG email/push — đúng luật Bộ F.
 */

import { useCallback, useEffect, useState } from "react";

export interface NotificationItem {
  /** Ổn định để lưu đã-đọc (kind + id nguồn) */
  id: string;
  kind: "gri" | "reminder" | "digest";
  title: string;
  detail: string;
}

export interface NotificationCenterProps {
  userId: string;
  griValue: number | null;
  griDate?: string | null;
  reminders: Array<{ itemId: number; name: string; daysSince: number | null; overdue: boolean }>;
  digestWeekOf: string | null;
}

export const notifReadKey = (userId: string): string => `si_notif_read_${userId}`;

/** GRI vượt ngưỡng "theo dõi" (26) trở lên mới thành thông báo (R16) */
export function griLevelLabel(v: number): string {
  if (v >= 76) return "cảnh báo đỏ";
  if (v >= 51) return "cảnh báo vàng";
  return "theo dõi";
}

/** Pure — gom items từ data đã fetch (dễ test không đụng localStorage) */
export function buildNotifications({
  griValue,
  griDate,
  reminders,
  digestWeekOf,
}: Omit<NotificationCenterProps, "userId">): NotificationItem[] {
  const items: NotificationItem[] = [];
  if (griValue !== null && griValue >= 26) {
    items.push({
      id: `gri-${griDate ?? "latest"}`,
      kind: "gri",
      title: `GRI ${Math.round(griValue * 10) / 10} — mức ${griLevelLabel(griValue)}`,
      detail: `Phiên ${griDate ?? "gần nhất"} vượt ngưỡng theo dõi (26). Xem chi tiết ở card GRI trên Dashboard.`,
    });
  }
  for (const r of reminders) {
    if (r.overdue) {
      items.push({
        id: `reminder-${r.itemId}`,
        kind: "reminder",
        title: `${r.name} quá hạn định giá`,
        detail: `${r.daysSince ?? "?"} ngày chưa định giá lại — bấm "Định giá lại" ở section Nhắc định giá.`,
      });
    }
  }
  if (digestWeekOf) {
    items.push({
      id: `digest-${digestWeekOf}`,
      kind: "digest",
      title: `Tổng hợp tuần ${digestWeekOf} sẵn sàng`,
      detail: 'Card "Tổng hợp tuần" trên Dashboard — mở rộng để xem.',
    });
  }
  return items;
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
  griValue,
  griDate,
  reminders,
  digestWeekOf,
}: NotificationCenterProps) {
  const items = buildNotifications({ griValue, griDate, reminders, digestWeekOf });
  const [open, setOpen] = useState(false);
  const [readIds, setReadIds] = useState<string[]>(() => readStoredIds(userId));

  // đổi user → đọc lại key riêng của user đó
  useEffect(() => {
    setReadIds(readStoredIds(userId));
  }, [userId]);

  const unread = items.filter((i) => !readIds.includes(i.id));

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
        className="relative rounded bg-slate-800 px-3 py-1.5 text-sm hover:bg-slate-700"
        onClick={() => setOpen((o) => !o)}
        data-testid="notif-toggle"
        aria-label="Thông báo"
      >
        🔔 Thông báo
        {unread.length > 0 && (
          <span
            className="absolute -right-1 -top-1 rounded-full bg-rose-600 px-1.5 text-xs font-bold text-white"
            data-testid="notif-badge"
          >
            {unread.length}
          </span>
        )}
      </button>
      {open && (
        <div
          className="absolute right-0 z-40 mt-2 w-80 rounded-lg bg-slate-800 p-3 shadow-xl"
          data-testid="notif-panel"
        >
          {items.length === 0 ? (
            <p className="text-sm text-slate-400" data-testid="notif-empty">
              Không có thông báo mới.
            </p>
          ) : (
            <>
              <ul className="space-y-2" data-testid="notif-list">
                {items.map((n) => (
                  <li
                    key={n.id}
                    className={`rounded px-2 py-1.5 text-sm ${
                      readIds.includes(n.id) ? "bg-slate-900 text-slate-500" : "bg-slate-900"
                    }`}
                    data-testid={`notif-item-${n.id}`}
                  >
                    <p className="font-medium">{n.title}</p>
                    <p className="text-xs text-slate-400">{n.detail}</p>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="mt-2 w-full rounded bg-slate-700 px-2 py-1 text-xs hover:bg-slate-600"
                onClick={markAllRead}
                data-testid="notif-mark-read"
              >
                Đánh dấu đã đọc tất cả
              </button>
            </>
          )}
          <p className="mt-2 text-[10px] text-slate-500">
            Thông báo in-app — KHÔNG gửi email/push.
          </p>
        </div>
      )}
    </div>
  );
}
