// API client — GRI hiện tại (B2-N14).
// Tách từ api.ts ở si-ui-5 để mọi tệp ≤ 250 dòng.

import { API_BASE_URL, getAuthHeaders } from "./core.js";

export type GriCurrent = {
  value: number | null;
  ts: string | null;
  /** B3-N43 L2: nhãn độ tươi từ /api/gri/current (optional — contract cũ không có) */
  date?: string;
  stale?: boolean;
  staleDays?: number;
  stalePillars?: string[];
  /** B3-N44 L3: cấu hình model đang chạy (nhãn UI lấy từ đây) */
  model?: { label: string; f1: number; f1Source: string };
};

/**
 * Lấy GRI hiện tại. Normalize phòng shape endpoint đổi: chấp nhận
 * `{gri, ts}` / `{gri, timestamp}` / `{value, ...}` / lồng `{current: {...}}`.
 * Giá trị thiếu, không phải số, hay endpoint lỗi → trả {value: null} —
 * Dashboard hiển thị "chưa có dữ liệu" thay vì crash.
 */
export async function fetchGriCurrent(): Promise<GriCurrent> {
  try {
    // Route /api/gri/current cần Bearer (401 nếu thiếu) — trước đây gọi trần nên Dashboard luôn không có GRI.
    const res = await fetch(`${API_BASE_URL}/api/gri/current`, { headers: getAuthHeaders() });
    if (!res.ok) return { value: null, ts: null };
    const body = (await res.json()) as Record<string, unknown>;
    const nested = body.current as Record<string, unknown> | undefined;
    const raw = body.gri ?? body.value ?? nested?.gri;
    const rawTs = body.ts ?? body.timestamp ?? nested?.ts;
    const value = typeof raw === "number" && Number.isFinite(raw) ? raw : null;
    // B3-N43 L2: pass-through nhãn độ tươi (stale/staleDays/stalePillars/date)
    const rawDate = body.date ?? nested?.date;
    const rawStale = body.stale;
    const rawStaleDays = body.staleDays;
    const rawPillars = body.stalePillars;
    const rawModel = body.model as
      | { label: string; f1: number; f1Source: string }
      | undefined;
    return {
      value,
      ts: typeof rawTs === "string" ? rawTs : null,
      ...(typeof rawDate === "string" ? { date: rawDate } : {}),
      ...(rawStale === true ? { stale: true } : {}),
      ...(typeof rawStaleDays === "number" ? { staleDays: rawStaleDays } : {}),
      ...(Array.isArray(rawPillars) ? { stalePillars: rawPillars as string[] } : {}),
      ...(rawModel && typeof rawModel.f1 === "number" ? { model: rawModel } : {}),
    };
  } catch {
    return { value: null, ts: null };
  }
}
