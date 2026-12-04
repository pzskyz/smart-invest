import { griEventAlerts, type GriEventAlert } from "@smart-invest/shared";

/**
 * B3-N42 — F4: logic THUẦN của chuông thông báo (tách từ NotificationCenter.tsx
 * ở si-ui-4 để file gọn).
 *
 * Gom thông báo từ data đã fetch sẵn: GRI — B3-N45 L5 THEO SỰ KIỆN
 * (griEventAlerts từ shared: vượt lên band / Δ≥10 / Δ≥20/7 phiên; GRI đứng
 * yên trong band → KHÔNG tạo thông báo mới — bắt lỗi nhiễu E6), valuation
 * reminders overdue, weekly digest tuần hiện có, nhãn stale B3-N43 (griStale),
 * nhắc cân bằng lại theo quý và sự kiện mã theo dõi (K4).
 *
 * KHÔNG bảng DB, KHÔNG API mới, KHÔNG email/push — đúng luật Bộ F.
 */

export interface NotificationItem {
  /** Ổn định để lưu đã-đọc (kind + id nguồn) */
  id: string;
  kind: "gri" | "reminder" | "digest" | "stale" | "rebalance" | "watch";
  title: string;
  detail: string;
  /** Nơi chứa nội dung liên quan — bấm thông báo thì điều hướng tới đây (hash route) */
  href: string;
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
}: {
  griHistory?: Array<{ date: string; gri: number }>;
  griStale?: { stale?: boolean; staleDays?: number; stalePillars?: string[] };
  reminders: Array<{ itemId: number; name: string; daysSince: number | null; overdue: boolean }>;
  digestWeekOf: string | null;
  allocationGap?: {
    state: string;
    flaggedCount: number;
    threshold: number;
    layers: Array<{ label: string; flagged: boolean; gapPoints: number }>;
  } | null;
  today?: Date;
  watchEvents?: Array<{ id: string; symbol: string; kind: "gia" | "tin"; text: string }>;
}): NotificationItem[] {
  const items: NotificationItem[] = [];

  for (const e of watchEvents ?? []) {
    items.push({
      id: e.id,
      kind: "watch",
      title: `${e.symbol}: ${e.kind === "gia" ? "biến động giá" : "tin mới có nhắc mã"}`,
      detail: e.text,
      href: `#/stock/${encodeURIComponent(e.symbol)}`,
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
        detail: `${flagged.map((l) => `${l.label} lệch ${fmt(l.gapPoints)} điểm %`).join("; ")} (ngưỡng ${allocationGap.threshold} điểm %).`,
        href: "#/my-allocation",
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
        detail: "Kiểm tra định kỳ theo quý giúp tỷ trọng các loại tài sản không trôi xa dải bạn đã chọn.",
        href: "#/my-allocation",
      });
    }
  }

  // B3-N45 L5 — GRI THEO SỰ KIỆN: chỉ sự kiện (vượt lên band / Δ≥10 /
  // Δ≥20/7 phiên) → id theo sự kiện, đứng yên band → 0 thông báo mới.
  const events: GriEventAlert[] =
    griHistory && griHistory.length >= 2 ? griEventAlerts(griHistory) : [];
  const latestDate =
    griHistory && griHistory.length > 0
      ? [...griHistory].sort((a, b) => (a.date < b.date ? -1 : 1))[griHistory.length - 1]!.date
      : null;
  for (const e of events.filter((ev) => ev.date === latestDate)) {
    items.push({
      id: e.id,
      kind: "gri",
      title: e.label,
      detail: e.detail,
      href: "#/gri",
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
      href: "#/gri",
    });
  }

  for (const r of reminders) {
    if (r.overdue) {
      items.push({
        id: `reminder-${r.itemId}`,
        kind: "reminder",
        title: `${r.name} quá hạn định giá`,
        detail: `${r.daysSince ?? "?"} ngày chưa định giá lại.`,
        href: "#/dashboard",
      });
    }
  }
  if (digestWeekOf) {
    items.push({
      id: `digest-${digestWeekOf}`,
      kind: "digest",
      title: `Tổng hợp tuần ${digestWeekOf} sẵn sàng`,
      detail: "Mở Tổng quan để xem bản tổng hợp.",
      href: "#/dashboard",
    });
  }
  return items;
}
