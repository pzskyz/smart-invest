/**
 * B3-N42 — F4: Notification center IN-APP — component THUẦN web.
 *
 * Gom thông báo từ data Dashboard đã fetch sẵn (props): GRI — B3-N45 L5
 * THEO SỰ KIỆN (griEventAlerts từ shared: vượt lên band / Δ≥10 / Δ≥20/7 phiên;
 * GRI đứng yên trong band → KHÔNG tạo thông báo mới — bắt lỗi nhiễu E6),
 * valuation reminders overdue, weekly digest tuần hiện có, nhãn stale
 * B3-N43 (griStale). Badge số chưa đọc + panel danh sách; "Đánh dấu đã đọc"
 * ghi localStorage per-user (key `si_notif_read_<userId>`).
 *
 * KHÔNG bảng DB, KHÔNG API mới, KHÔNG email/push — đúng luật Bộ F.
 */

import { useCallback, useEffect, useState } from "react";
import { griEventAlerts, type GriEventAlert } from "@smart-invest/shared";

export interface NotificationItem {
  /** Ổn định để lưu đã-đọc (kind + id nguồn) */
  id: string;
  kind: "gri" | "reminder" | "digest" | "stale" | "rebalance" | "watch";
  title: string;
  detail: string;
}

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

/** Nhắc xem lại phân bổ đầu mỗi quý: 14 ngày đầu quý (nghiên cứu 03/12 — cân bằng lại theo quý giữ được ngưỡng sụt giảm). */
export const REBALANCE_QUARTER_WINDOW_DAYS = 14;

export const notifReadKey = (userId: string): string => `si_notif_read_${userId}`;

/** Pure — gom items từ data đã fetch (dễ test không đụng localStorage) */
export function buildNotifications({
  griHistory,
  griStale,
  reminders,
  digestWeekOf,
  allocationGap,
  today = new Date(),
  watchEvents,
}: Omit<NotificationCenterProps, "userId">): NotificationItem[] {
  const items: NotificationItem[] = [];

  for (const e of watchEvents ?? []) {
    items.push({
      id: e.id,
      kind: "watch",
      title: `${e.symbol}: ${e.kind === "gia" ? "biến động giá" : "tin mới có nhắc mã"}`,
      detail: `${e.text} Xem #/watchlist.`,
    });
  }

  // Nhắc cân bằng lại: (1) lớp lệch dải > ngưỡng — id theo tháng + tập lớp lệch (đổi tập → nhắc mới);
  // (2) đầu quý — id theo quý. Chỉ khi đã có hồ sơ (allocationGap có mặt).
  if (allocationGap) {
    const ym = today.toISOString().slice(0, 7);
    const flagged = allocationGap.layers.filter((l) => l.flagged);
    if (allocationGap.state === "ok" && flagged.length > 0) {
      const fmt = (x: number) => Math.abs(x).toFixed(1).replace(".", ",");
      items.push({
        id: `rebalance-gap-${ym}-${flagged.map((l) => l.label).join("|")}`,
        kind: "rebalance",
        title: `Phân bổ lệch dải ở ${flagged.length} loại tài sản`,
        detail: `${flagged.map((l) => `${l.label} lệch ${fmt(l.gapPoints)} điểm %`).join("; ")} (ngưỡng ${allocationGap.threshold} điểm %). Xem #/my-allocation.`,
      });
    }
    const m = today.getUTCMonth();
    const qStart = new Date(Date.UTC(today.getUTCFullYear(), m - (m % 3), 1));
    const dayInQ = Math.floor((today.getTime() - qStart.getTime()) / 86_400_000);
    if (dayInQ < REBALANCE_QUARTER_WINDOW_DAYS) {
      const q = `${today.getUTCFullYear()}Q${Math.floor(m / 3) + 1}`;
      items.push({
        id: `rebalance-quarter-${q}`,
        kind: "rebalance",
        title: `Đầu quý ${q}: xem lại phân bổ`,
        detail: "Kiểm tra định kỳ theo quý giúp tỷ trọng các loại tài sản không trôi xa dải bạn đã chọn. Xem #/my-allocation.",
      });
    }
  }

  // B3-N45 L5 — GRI THEO SỰ KIỆN: chỉ sự kiện (vượt lên band / Δ≥10 /
  // Δ≥20/7 phiên) → id theo sự kiện, đứng yên band → 0 thông báo mới.
  const events: GriEventAlert[] =
    griHistory && griHistory.length >= 2 ? griEventAlerts(griHistory) : [];
  const latestDate =
    griHistory && griHistory.length > 0
      ? [...griHistory].sort((a, b) => (a.date < b.date ? -1 : 1))[
          griHistory.length - 1
        ]!.date
      : null;
  for (const e of events.filter((ev) => ev.date === latestDate)) {
    items.push({
      id: e.id,
      kind: "gri",
      title: e.label,
      detail: `${e.detail} Xem chi tiết ở card GRI trên Dashboard.`,
    });
  }

  // B3-N43 → B3-N45: nhãn độ tươi vào chuông (stale là TRẠNG THÁI — id cố
  // định "gri-stale", đánh dấu đã đọc sẽ tắt cho đến khi có phiên mới).
  if (griStale?.stale === true) {
    items.push({
      id: "gri-stale",
      kind: "stale",
      title: "Dữ liệu GRI cũ",
      detail: `dữ liệu cũ ${griStale.staleDays ?? "?"} phiên — ${(
        griStale.stalePillars ?? []
      ).join(", ")}.`,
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
  griHistory,
  griStale,
  reminders,
  digestWeekOf,
}: NotificationCenterProps) {
  const items = buildNotifications({
    griHistory,
    griStale,
    reminders,
    digestWeekOf,
  });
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
        className="relative rounded-control border border-line-strong bg-raised px-3 py-1.5 text-sm text-ink hover:bg-raised-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        onClick={() => setOpen((o) => !o)}
        data-testid="notif-toggle"
        aria-label="Thông báo"
        aria-expanded={open}
      >
        <span aria-hidden="true">🔔</span>
        <span className="hidden sm:inline">Thông báo</span>
        {unread.length > 0 && (
          <span
            className="absolute -right-1 -top-1 rounded-full bg-accent-strong px-1.5 text-xs font-bold text-accent-ink"
            data-testid="notif-badge"
          >
            {unread.length}
          </span>
        )}
      </button>
      {open && (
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
                    <p className="font-medium">{n.title}</p>
                    <p className="text-xs text-ink-muted">{n.detail}</p>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="mt-2 w-full rounded-control bg-raised px-2 py-1 text-xs text-ink hover:bg-raised-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                onClick={markAllRead}
                data-testid="notif-mark-read"
              >
                Đánh dấu đã đọc tất cả
              </button>
            </>
          )}
          <p className="mt-2 text-[10px] text-ink-subtle">
            Thông báo in-app — KHÔNG gửi email/push.
          </p>
        </div>
      )}
    </div>
  );
}
