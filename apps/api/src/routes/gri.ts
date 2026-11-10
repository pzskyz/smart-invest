import type { FastifyInstance } from "fastify";
import { promises as fs } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  loadCsvDir,
  findResearchDataDir,
  factorForPillar,
  scoreDaily,
  CANDIDATE_WEIGHTS,
} from "@smart-invest/backtest";

// ── B3-N12: GRI hằng ngày ────────────────────────────────────
// Script scripts/gri-daily.ts gọi runGriDaily() ở đây để tính GRI phiên
// mới nhất từ dataset research/data/ → ghi research/data/gri_daily.csv
// (idempotent — chạy lại cùng ngày không nhân đôi dòng).
// Route GET /api/gri/current đọc dòng mới nhất → trả theo CONTRACT cố định
// (B2-N14 Dashboard phụ thuộc — KHÔNG đổi shape sau khi commit):
//   { gri: number, ts: ISO, source: string, threshold: 26 }
//   chưa có snapshot → { gri: null, ts: null } (HTTP 200).

const GRI_CSV_NAME = "gri_daily.csv";
const GRI_THRESHOLD = 26; // ngưỡng cảnh báo dưới — R16 (backtest 2020-2025)
const CACHE_TTL_MS = 5 * 60 * 1000; // cache in-memory 5 phút

export interface GriDailyRow {
  date: string;
  gri: number;
  market_component: number;
  macro_component: number;
  /** B3-N23: component trụ Tâm lý 0–1 (TB score tin ngày phiên; ffill ≤7 ngày; 0 graceful) */
  sentiment_component?: number;
}

/** Snapshot theo CONTRACT /api/gri/current */
export interface GriSnapshot {
  gri: number | null;
  ts: string | null;
  source?: string;
  threshold?: number;
  /** Ngày phiên GRI (yyyy-mm-dd) — UI hiển thị "GRI phiên {date}" */
  date?: string;
}

/**
 * Tìm thư mục research/data từ vị trí file này (file:// URL → path trước
 * khi truyền findResearchDataDir — file:// URL làm loop đi lên miss root).
 */
function defaultDataDir(): Promise<string> {
  return findResearchDataDir(fileURLToPath(import.meta.url));
}

/**
 * Tính GRI phiên mới nhất từ dataset trong dataDir (engine B2-N10 —
 * bộ trọng số chính thức 3-trụ MVP 43,75/31,25/25, Tâm lý/Địa chính trị
 * = 0 theo mệnh đề R16) → ghi 1 dòng vào outFile (mặc định
 * <dataDir>/gri_daily.csv). Idempotent: dòng cùng date được THAY (không
 * nhân đôi).
 *
 * Trả về dòng đã ghi, hoặc null nếu dataset không đủ factor.
 */
export async function runGriDaily(
  dataDirInput?: string,
  outFileInput?: string,
): Promise<GriDailyRow | null> {
  const dataDir = dataDirInput ?? (await defaultDataDir());
  const outFile =
    outFileInput ?? join(dataDir, GRI_CSV_NAME);

  const priceData = await loadCsvDir(dataDir);

  // Factor từng trụ (z-score magnitude) — Tâm lý/Địa chính trị không có
  // ticker (mảng rỗng) → factor rỗng → scoreDaily dùng trung tính 50.
  const factors = {
    market: factorForPillar(priceData, [
      "VNINDEX",
      "VN30",
      "GSPC",
      "DJI",
      "IXIC",
    ]),
    macro: factorForPillar(priceData, [
      "DXY",
      "GC=F",
      "WTI",
      "BZ",
      "HG",
      "TNX",
      "IRX",
    ]),
    sentiment: factorForPillar(priceData, []),
    geopolitical: factorForPillar(priceData, []),
    credit: factorForPillar(priceData, []),
  };

  // Bộ trọng số chính thức 3-trụ MVP (B2-N10 nghiệm thu, plan v0.5 mục 4.2)
  const weights =
    CANDIDATE_WEIGHTS.find((w) => w.label.includes("3-trụ MVP")) ??
    CANDIDATE_WEIGHTS[1];

  const scored = scoreDaily(factors, weights);
  if (scored.length === 0) return null;
  const latest = scored[scored.length - 1];

  // Component riêng từng trụ có data (scoreDaily đã clamps tổng 0–100)
  const marketRaw = factors.market.get(latest.date) ?? 50;
  const macroRaw = factors.macro.get(latest.date) ?? 50;
  // B3-N23: sentiment component từ sentiment_scored.csv (TB score tin ngày
  // phiên; không có tin ngày đó → ffill ngày gần nhất ≤7 ngày; không có gì → 0)
  const sentimentComponent = await computeSentimentComponent(dataDir, latest.date);
  const row: GriDailyRow = {
    date: latest.date,
    gri: latest.gri,
    market_component: Math.round(marketRaw * weights.market) / 100,
    macro_component: Math.round(macroRaw * weights.macro) / 100,
    sentiment_component: sentimentComponent,
  };

  // Idempotent: bỏ dòng cũ cùng date rồi append dòng mới (giữ sentiment
  // component cũ của các dòng chưa có cột mới — undefined → không ghi)
  const existing = await readGriRows(outFile).catch(() => []);
  const kept = existing.filter((r) => r.date !== row.date);
  const hasNewCol =
    row.sentiment_component !== undefined ||
    existing.some((r) => r.sentiment_component !== undefined);
  const lines = [
    hasNewCol
      ? "date,gri,market_component,macro_component,sentiment_component"
      : "date,gri,market_component,macro_component",
  ];
  for (const r of [...kept, row]) {
    const base = `${r.date},${r.gri},${r.market_component},${r.macro_component}`;
    lines.push(
      r.sentiment_component !== undefined
        ? `${base},${r.sentiment_component}`
        : base,
    );
  }
  await fs.writeFile(outFile, lines.join("\n") + "\n", "utf-8");
  return row;
}

/**
 * B3-N23 — sentiment component 0–1 cho ngày phiên:
 * trung bình score tin của NGÀY PHIÊN từ sentiment_scored.csv (đọc file
 * quoted CSV an toàn); không có tin ngày đó → ffill giá trị ngày gần nhất
 * ≤7 ngày; không có gì → 0 (graceful — trụ chưa có data theo mệnh đề cũ).
 */
export async function computeSentimentComponent(
  dataDir: string,
  sessionDate: string,
): Promise<number> {
  const csvPath = join(dataDir, "sentiment_scored.csv");
  try {
    const raw = await fs.readFile(csvPath, "utf-8");
    const lines = raw.trim().split("\n");
    if (lines.length < 2) return 0;

    // Parse quoted CSV (headline có dấu phẩy) — cột date (0) và sentiment (5)
    const byDate = new Map<string, number[]>();
    for (let i = 1; i < lines.length; i++) {
      const cols: string[] = [];
      let cur = "";
      let inQuote = false;
      for (const c of lines[i]) {
        if (c === '"') {
          inQuote = !inQuote;
          continue;
        }
        if (c === "," && !inQuote) {
          cols.push(cur);
          cur = "";
          continue;
        }
        cur += c;
      }
      cols.push(cur);
      const date = cols[0]?.trim();
      const sentiment = Number(cols[5]);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(sentiment)) continue;
      const arr = byDate.get(date) ?? [];
      arr.push(sentiment);
      byDate.set(date, arr);
    }
    if (byDate.size === 0) return 0;

    // Ngày phiên có tin → TB; ngược lại ffill gần nhất ≤7 ngày (đi lùi)
    const avg = (d: string): number | null => {
      const arr = byDate.get(d);
      return arr && arr.length > 0 ? arr.reduce((x, y) => x + y, 0) / arr.length : null;
    };

    const direct = avg(sessionDate);
    if (direct !== null) return Number(direct.toFixed(4));

    for (let back = 1; back <= 7; back++) {
      const d = new Date(sessionDate + "T00:00:00Z");
      d.setUTCDate(d.getUTCDate() - back);
      const key = d.toISOString().slice(0, 10);
      const v = avg(key);
      if (v !== null) return Number(v.toFixed(4));
    }
    return 0;
  } catch {
    return 0; // file thiếu/hỏng → graceful 0 (trụ chưa có data)
  }
}

/** Đọc các dòng gri_daily.csv (bỏ header, parse số an toàn). */
async function readGriRows(outFile: string): Promise<GriDailyRow[]> {
  const raw = await fs.readFile(outFile, "utf-8");
  const lines = raw.trim().split("\n");
  const rows: GriDailyRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(",");
    const date = cols[0]?.trim();
    const gri = Number(cols[1]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(gri)) continue;
    rows.push({
      date,
      gri,
      market_component: Number(cols[2]) || 0,
      macro_component: Number(cols[3]) || 0,
    });
  }
  return rows;
}

/**
 * Đọc snapshot GRI mới nhất từ dataDir → theo CONTRACT.
 * File thiếu/hỏng/rỗng → { gri: null, ts: null } (không lỗi).
 */
export async function readGriSnapshot(
  dataDirInput?: string,
): Promise<GriSnapshot> {
  const dataDir = dataDirInput ?? (await defaultDataDir());
  const outFile = join(dataDir, GRI_CSV_NAME);

  let rows: GriDailyRow[];
  let mtimeMs: number;
  try {
    rows = await readGriRows(outFile);
    mtimeMs = (await fs.stat(outFile)).mtimeMs;
  } catch {
    return { gri: null, ts: null };
  }
  if (rows.length === 0) return { gri: null, ts: null };

  // Dòng mới nhất theo date (file có thể không sort sau khi update dòng cũ)
  const latest = rows.reduce((a, b) => (a.date > b.date ? a : b));
  return {
    gri: latest.gri,
    ts: new Date(mtimeMs).toISOString(),
    source: `gri_daily.csv — engine 3-trụ MVP 43,75/31,25/25 (B2-N10), ngưỡng ${GRI_THRESHOLD} (R16)`,
    threshold: GRI_THRESHOLD,
    date: latest.date,
  };
}

// Cache in-memory 5 phút cho route
let cache: { at: number; snapshot: GriSnapshot } | null = null;

export interface GriHistoryRow {
  date: string;
  gri: number;
  source: string;
}

/** Đọc toàn bộ lịch sử gri_daily.csv → rows (sorted theo date tăng dần) */
export async function readGriHistory(
  dataDirInput?: string,
): Promise<GriHistoryRow[]> {
  const dataDir = dataDirInput ?? (await defaultDataDir());
  let rows: GriDailyRow[];
  try {
    rows = await readGriRows(join(dataDir, GRI_CSV_NAME));
  } catch {
    return [];
  }
  const source = `gri_daily.csv — engine 3-trụ MVP 43,75/31,25/25 (B2-N10), ngưỡng ${GRI_THRESHOLD} (R16)`;
  return rows
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((r) => ({ date: r.date, gri: r.gri, source }));
}

export function registerGriRoutes(app: FastifyInstance): void {
  app.get("/api/gri/current", async () => {
    if (cache && Date.now() - cache.at < CACHE_TTL_MS) {
      return cache.snapshot;
    }
    const snapshot = await readGriSnapshot();
    cache = { at: Date.now(), snapshot };
    return snapshot;
  });

  // B3-N13: lịch sử GRI cho trang drill-down + sparkline.
  // File thiếu/rỗng → 200 {rows: []} (không lỗi — graceful).
  app.get("/api/gri/history", async () => {
    const rows = await readGriHistory();
    if (rows.length === 0) return { rows: [] };
    return { rows, contract: "26" };
  });
}

/** Path mặc định của research/data (dùng cho script entry) */
export async function defaultGriDataDir(): Promise<string> {
  return defaultDataDir();
}
