import { useEffect, useState } from "react";
import { API_BASE_URL, http } from "./api.js";
// B3-N45 L4: band MỘT NGUỒN từ packages/shared (plan 4.2) — hết thang local
// lệch biên 51 với Dashboard/Telegram (E5).
import { griBand } from "@smart-invest/shared";
import { bandText } from "./gri-band";
import { Card, Disclaimer, PageHeader } from "./ui";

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

// ── Band màu: nhãn + mức từ `griBand()` (packages/shared, L4);
//    MÀU thì lấy từ `./gri-band` — MỘT nguồn duy nhất cho toàn web ──────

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
      className="w-full h-30 text-accent"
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
          stroke="currentColor" className="text-ink-subtle"
          strokeDasharray="4 4"
        />
      ))}
      {rows.length >= 2 && (
        <polyline
          points={rows.map((r, i) => `${x(i)},${y(r.gri)}`).join(" ")}
          fill="none"
          stroke="currentColor" className="text-accent"
          strokeWidth="2"
        />
      )}
      {rows.map((r, i) => (
        <circle key={r.date} cx={x(i)} cy={y(r.gri)} r="3" fill="currentColor" className="text-accent">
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
      <PageHeader title="GRI — Chỉ số Rủi ro Toàn cầu (drill-down)" />

      {/* ── Điểm lớn + band ── */}
      <Card className="p-6 text-center">
        {gri !== null && gri !== undefined && band ? (
          <>
            <p className="text-sm text-slate-500 mb-1">Điểm GRI phiên mới nhất</p>
            <p className={`text-6xl font-bold tabular-nums ${bandText(band.id)}`}>
              {gri.toFixed(1)}
            </p>
            <p className={`text-sm font-medium mt-1 ${bandText(band.id)}`}>{band.label}</p>
            {current?.date && (
              <p className="text-xs text-ink-subtle mt-1">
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
          <p className="text-sm text-ink-muted" data-testid="gri-empty">
            Chưa có dữ liệu GRI — chạy script <code>npx tsx scripts/gri-daily.ts</code>.
          </p>
        )}
      </Card>

      {/* ── Sparkline lịch sử ── */}
      <Card className="p-4">
        <h2 className="text-lg font-semibold mb-3">Lịch sử GRI</h2>
        {history === null ? (
          <p className="text-sm text-ink-subtle">Đang tải…</p>
        ) : history.length === 0 ? (
          <p className="text-sm text-ink-muted" data-testid="history-empty">
            Chưa có lịch sử — dataset gri_daily.csv trống.
          </p>
        ) : (
          <>
            <Sparkline rows={history} />
            <p className="text-xs text-ink-subtle mt-2">
              Đường mờ: ngưỡng cảnh báo R16 26/51/76. {history.length} phiên chấm.
            </p>
          </>
        )}
      </Card>

      {/* ── 3 trụ cột ── */}
      <Card className="p-4">
        <h2 className="text-lg font-semibold mb-3">Trọng số 3 trụ (MVP)</h2>
        <div className="space-y-3">
          {PILLARS.map((p) => (
            <div key={p.name}>
              <div className="flex justify-between text-sm mb-1">
                <span>{p.name}</span>
                <span className="tabular-nums text-ink-muted">{p.weight}%</span>
              </div>
              <div className="h-2 rounded bg-raised">
                <div
                  className="h-2 rounded bg-accent-strong"
                  style={{ width: `${p.weight}%` }}
                />
              </div>
            </div>
          ))}
        </div>
        <p className="text-xs text-ink-subtle mt-3">
          Trụ còn lại (Tâm lý + Địa chính trị) = 0 MVP — chờ R17b/R14 tích hợp.
        </p>
      </Card>

      {/* ── Drill-down factors (roadmap) ── */}
      <Card className="p-4">
        <h2 className="text-lg font-semibold mb-2">Chi tiết yếu tố</h2>
        <p className="text-sm text-ink-muted">
          Chi tiết yếu tố từng ngày (factors) — roadmap: contract sẽ trả
          factors[] sau khi pipeline realtime (R16 cron) hoạt động.
        </p>
      </Card>

      {/* ── Nhãn beta bắt buộc — f1 từ API model (B3-N44 L3, KHÔNG gõ tay) ── */}
      <Disclaimer className="text-xs" data-testid="gri-beta-label">
        <p className="font-semibold">
          beta — đã backtest (f1=
          {current?.model ? current.model.f1.toFixed(2) : "?"}, plan v0.6 — CPI
          Macro), mô hình tham khảo, không phải tư vấn đầu tư.
        </p>
        <p className="mt-1">
          Nguồn: {latestSource ?? "research/data/gri_daily.csv"} · Ngưỡng R16:
          26/51/76 — backtest 2020-2025, không đảm bảo tương lai.
        </p>
      </Disclaimer>
    </div>
  );
}
