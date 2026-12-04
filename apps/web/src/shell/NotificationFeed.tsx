import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { API_BASE_URL, fetchGriCurrent, http } from "../api";
import { investorApi } from "../investorProfileApi";

/**
 * Dữ liệu cho CHUÔNG thông báo ở TopBar — gom ở cấp shell để mọi trang đều thấy
 * chuông, không phụ thuộc trang Dashboard (trước đó chuông nằm trong Dashboard
 * nên chỉ trang đó mới có).
 *
 * Mọi nguồn đều là endpoint ĐỌC có sẵn — KHÔNG thêm API, KHÔNG đụng apps/api.
 * Lỗi mọi nguồn → chuông im lặng, trang vẫn sống.
 */
export interface BellReminders {
  itemId: number;
  name: string;
  daysSince: number | null;
  overdue: boolean;
}

export interface BellAllocationGap {
  state: string;
  flaggedCount: number;
  threshold: number;
  layers: Array<{ label: string; flagged: boolean; gapPoints: number }>;
}

export interface BellWatchEvent {
  id: string;
  symbol: string;
  kind: "gia" | "tin";
  text: string;
}

export interface BellData {
  griHistory?: Array<{ date: string; gri: number }>;
  griStale?: { stale?: boolean; staleDays?: number; stalePillars?: string[] };
  reminders: BellReminders[];
  digestWeekOf: string | null;
  allocationGap: BellAllocationGap | null;
  watchEvents: BellWatchEvent[];
}

const EMPTY: BellData = {
  reminders: [],
  digestWeekOf: null,
  allocationGap: null,
  watchEvents: [],
};

const BellContext = createContext<BellData>(EMPTY);

/**
 * BellProvider — fetch dữ liệu chuông MỘT lần ở cấp shell, dùng chung cho
 * mọi trang. Mount ở AppShell nên chỉ fetch 1 lần cho cả phiên (không fetch
 * lại mỗi lần đổi trang).
 */
export function BellProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [data, setData] = useState<BellData>(EMPTY);

  useEffect(() => {
    let cancelled = false;
    const put = (patch: Partial<BellData>) => {
      if (!cancelled) setData((d) => ({ ...d, ...patch }));
    };

    // Lịch sử GRI (chuông theo SỰ KIỆN) + nhãn độ tươi
    void http<{ rows?: Array<{ date: string; gri: number }> }>(`${API_BASE_URL}/api/gri/history`)
      .then((d) => {
        if (Array.isArray(d?.rows)) put({ griHistory: d.rows });
      })
      .catch(() => undefined);

    void fetchGriCurrent()
      .then((g) => {
        if (g.stale !== undefined) {
          put({ griStale: { stale: g.stale, staleDays: g.staleDays, stalePillars: g.stalePillars } });
        }
      })
      .catch(() => undefined);

    // Nhắc định giá quá hạn
    void http<{ reminders?: Array<BellReminders> }>(
      `${API_BASE_URL}/api/valuation-reminders?userId=${encodeURIComponent(userId)}`,
    )
      .then((d) => {
        if (Array.isArray(d?.reminders)) {
          put({
            reminders: d.reminders.map((r) => ({
              itemId: r.itemId,
              name: r.name,
              daysSince: r.daysSince,
              overdue: r.overdue,
            })),
          });
        }
      })
      .catch(() => undefined);

    // Tuần tổng hợp — route mỏng, engine PURE, không query DB
    void http<{ weekOf?: string }>(`${API_BASE_URL}/api/weekly-digest`, { method: "POST", body: "{}" })
      .then((d) => {
        if (typeof d?.weekOf === "string") put({ digestWeekOf: d.weekOf });
      })
      .catch(() => undefined);

    // Chênh lệch so với phân bổ đã chọn
    void investorApi
      .myAllocationGap()
      .then((g) => {
        if (g && g.state === "ok") {
          put({
            allocationGap: {
              state: g.state,
              flaggedCount: g.flaggedCount,
              threshold: g.threshold,
              layers: g.layers.map((l) => ({ label: l.label, flagged: l.flagged, gapPoints: l.gapPoints })),
            },
          });
        }
      })
      .catch(() => undefined);

    // Sự kiện mã theo dõi
    void investorApi
      .watchlist()
      .then((w) => {
        if (w && Array.isArray(w.events)) {
          put({
            watchEvents: w.events.map((e) => ({ id: e.id, symbol: e.symbol, kind: e.kind, text: e.text })),
          });
        }
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const value = useMemo(() => data, [data]);
  return <BellContext.Provider value={value}>{children}</BellContext.Provider>;
}

/** Dữ liệu chuông (rỗng nếu chưa có provider). */
export function useBell(): BellData {
  return useContext(BellContext);
}
