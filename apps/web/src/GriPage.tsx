import { useEffect, useState } from "react";
import { API_BASE_URL, http } from "./api.js";

// ── Types (CONTRACT /api/gri/current + /api/gri/history — B3-N12/B3-N13) ──

interface GriCurrent {
  gri: number | null;
  ts: string | null;
  source?: string;
  threshold?: number;
  date?: string;
  /** B3-N43 L2: nhãn độ tươi */
  stale?: boolean;
  staleDays?: number;
  stalePillars?: string[];
  /** B3-N44 L3: cấu hình model đang chạy — nhãn f1 lấy từ đây, KHÔNG gõ tay */
  model?: { label: string; f1: number; f1Source: string };
}

interface GriHistoryRow {
  date: string;
  gri: number;
  source: string;
}

interface GriHistory {
  rows: GriHistoryRow[];
  contract?: string;
}

// ── Band màu theo ngưỡng R16 (26/51/76) ─────────────────────

interface Band {
  label: string;
  textClass: string;
  barClass: string;
}

function griBand(gri: number): Band {
  if (gri < 26) {
    return { label: "LOW (dưới 26)", textClass: "text-emerald-600", barClass: "bg-emerald-500" };
  }
  if (gri < 51) {
    return { label: "AMBER trung bình (26–51)", textClass: "text-amber-600", barClass: "bg-amber-500" };
  }
  if (gri < 76) {
    return { label: "ORANGE cao (51–76)", textClass: "text-orange-600", barClass: "bg-orange-500" };
  }
  return { label: "RED rủi ro cao (≥76)", textClass: "text-red-600", barClass: "bg-red-500" };
}

// ── Sparkline SVG inline (không dependency) ──────────────────

function Sparkline({ rows }: { rows: GriHistoryRow[] }) {
  if (rows.length === 0) return null;
  const w = 560;
  const h = 120;
  const pad = 8;
  const values = rows.map((r) => r.gri);
  const min = Math.min(...values, 0);
  const max = Math.max(...values, 100);
  const x = (i: number) =>
    rows.length === 1 ? w / 2 : pad + (i * (w - 2 * pad)) / (rows.length - 1);
  const y = (v: number) => h - pad - ((v - min) * (h - 2 * pad)) / (max - min);

  // Đường ngưỡng R16 26/51/76 — line mờ
  const thresholdLines = [26, 51, 76].filter((t) => t >= min && t <= max);

  return (
    <svg
      data-testid="gri-sparkline"
      viewBox={`0 0 ${w} ${h}`}
      className="w-full h-30"
      role="img"
      aria-label="Sparkline lịch sử GRI"
    >
      {thresholdLines.map((t) => (
        <line
          key={t}
          x1={pad}
          x2={w - pad}
          y1={y(t)}
          y2={y(t)}
          stroke="#cbd5e1"
          strokeDasharray="4 4"
        />
      ))}
      {rows.length >= 2 && (
        <polyline
          points={rows.map((r, i) => `${x(i)},${y(r.gri)}`).join(" ")}
          fill="none"
          stroke="#2563eb"
          strokeWidth="2"
        />
      )}
      {rows.map((r, i) => (
        <circle key={r.date} cx={x(i)} cy={y(r.gri)} r="3" fill="#2563eb">
          <title>{`${r.date}: ${r.gri.toFixed(1)}`}</title>
        </circle>
      ))}
    </svg>
  );
}

// ── 3 trụ cột MVP (B2-N10 weights chính thức) ────────────────

const PILLARS = [
  { name: "Market (thị trường)", weight: 43.75 },
  { name: "Macro (vĩ mô)", weight: 31.25 },
  { name: "Credit (tín dụng)", weight: 25 },
];

// ── Component ────────────────────────────────────────────────

export default function GriPage() {
  const [current, setCurrent] = useState<GriCurrent | null>(null);
  const [history, setHistory] = useState<GriHistoryRow[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    http<GriCurrent>(`${API_BASE_URL}/api/gri/current`)
      .then((d) => {
        if (!cancelled) setCurrent(d);
      })
      .catch(() => {
        if (!cancelled) setCurrent({ gri: null, ts: null });
      });
    http<GriHistory>(`${API_BASE_URL}/api/gri/history`)
      .then((d) => {
        if (!cancelled) setHistory(d.rows ?? []);
      })
      .catch(() => {
        if (!cancelled) setHistory([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const gri = current?.gri;
  const band = gri !== null && gri !== undefined ? griBand(gri) : null;
  const latestSource = history && history.length > 0 ? history[history.length - 1].source : current?.source;

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-6">
      <h1 className="text-2xl font-bold">
        GRI — Chỉ số Rủi ro Toàn cầu (drill-down)
      </h1>

      {/* ── Điểm lớn + band ── */}
      <div className="border rounded-lg p-6 text-center">
        {gri !== null && gri !== undefined && band ? (
          <>
            <p className="text-sm text-slate-500 mb-1">Điểm GRI phiên mới nhất</p>
            <p className={`text-6xl font-bold tabular-nums ${band.textClass}`}>
              {gri.toFixed(1)}
            </p>
            <p className={`text-sm font-medium mt-1 ${band.textClass}`}>
              {band.label}
            </p>
            {current?.date && (
              <p className="text-xs text-slate-400 mt-1">
                Ngày chấm: {current.date}
              </p>
            )}
            {current?.stale === true && (
              <p className="text-xs text-amber-600 mt-1" data-testid="gri-stale-label">
                ⚠️ dữ liệu cũ {current.staleDays ?? "?"} phiên —{" "}
                {(current.stalePillars ?? []).join(", ")}
              </p>
            )}
          </>
        ) : (
          <p className="text-sm text-slate-500" data-testid="gri-empty">
            Chưa có dữ liệu GRI — chạy script <code>npx tsx scripts/gri-daily.ts</code>.
          </p>
        )}
      </div>

      {/* ── Sparkline lịch sử ── */}
      <div className="border rounded-lg p-4">
        <h2 className="text-lg font-semibold mb-3">Lịch sử GRI</h2>
        {history === null ? (
          <p className="text-sm text-slate-400">Đang tải…</p>
        ) : history.length === 0 ? (
          <p className="text-sm text-slate-500" data-testid="history-empty">
            Chưa có lịch sử — dataset gri_daily.csv trống.
          </p>
        ) : (
          <>
            <Sparkline rows={history} />
            <p className="text-xs text-slate-400 mt-2">
              Đường mờ: ngưỡng cảnh báo R16 26/51/76. {history.length} phiên chấm.
            </p>
          </>
        )}
      </div>

      {/* ── 3 trụ cột ── */}
      <div className="border rounded-lg p-4">
        <h2 className="text-lg font-semibold mb-3">Trọng số 3 trụ (MVP)</h2>
        <div className="space-y-3">
          {PILLARS.map((p) => (
            <div key={p.name}>
              <div className="flex justify-between text-sm mb-1">
                <span>{p.name}</span>
                <span className="tabular-nums text-slate-500">{p.weight}%</span>
              </div>
              <div className="h-2 rounded bg-slate-100">
                <div
                  className="h-2 rounded bg-blue-500"
                  style={{ width: `${p.weight}%` }}
                />
              </div>
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-400 mt-3">
          Trụ còn lại (Tâm lý + Địa chính trị) = 0 MVP — chờ R17b/R14 tích hợp.
        </p>
      </div>

      {/* ── Drill-down factors (roadmap) ── */}
      <div className="border rounded-lg p-4">
        <h2 className="text-lg font-semibold mb-2">Chi tiết yếu tố</h2>
        <p className="text-sm text-slate-500">
          Chi tiết yếu tố từng ngày (factors) — roadmap: contract sẽ trả
          factors[] sau khi pipeline realtime (R16 cron) hoạt động.
        </p>
      </div>

      {/* ── Nhãn beta bắt buộc — f1 từ API model (B3-N44 L3, KHÔNG gõ tay) ── */}
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-xs text-yellow-800" data-testid="gri-beta-label">
        <p className="font-semibold">
          beta — đã backtest (f1=
          {current?.model ? current.model.f1.toFixed(2) : "?"}, plan v0.6 — CPI
          Macro), mô hình tham khảo, không phải tư vấn đầu tư.
        </p>
        <p className="mt-1">
          Nguồn: {latestSource ?? "research/data/gri_daily.csv"} · Ngưỡng R16:
          26/51/76 — backtest 2020-2025, không đảm bảo tương lai.
        </p>
      </div>
    </div>
  );
}
