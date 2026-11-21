import type { FastifyInstance } from "fastify";
import { promises as fs } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  loadCsvDir,
  findResearchDataDir,
  buildGriFactors,
  scoreDaily,
  officialGriWeights,
  GRI_MODEL,
  CPI_TICKERS,
  MACRO_TICKERS,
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
  /** B3-N43 L2: ngày dữ liệu đầu vào CŨ NHẤT mỗi trụ (min last-date) — nhãn độ tươi */
  inputs_market?: string;
  inputs_macro?: string;
  inputs_sentiment?: string;
}

/** B3-N43 L2 — đếm PHIÊN giao dịch (thứ 2–6, bỏ lễ — xấp xỉ ghi chú) từ
 * ngày `from` (loại) đến `to` (gồm). from ≥ to → 0. Pure — test được. */
export function countTradingDays(fromIso: string, toIso: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromIso) || !/^\d{4}-\d{2}-\d{2}$/.test(toIso)) return 0;
  if (toIso <= fromIso) return 0;
  const start = new Date(fromIso + "T00:00:00Z");
  const end = new Date(toIso + "T00:00:00Z");
  let count = 0;
  for (let d = new Date(start); d < end; d.setUTCDate(d.getUTCDate() + 1)) {
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) count++;
  }
  return count;
}

/** Ngày đầu vào CŨ NHẤT của 1 nhóm ticker (min last-date trong priceData) */
function oldestInputDate(
  priceData: Map<string, import("@smart-invest/shared").PriceSeries>,
  tickers: string[],
): string | null {
  let min: string | null = null;
  for (const t of tickers) {
    const rows = priceData.get(t)?.rows;
    const last = rows && rows.length > 0 ? rows[rows.length - 1]?.date : undefined;
    if (last && (min === null || last < min)) min = last;
  }
  return min;
}

/** Snapshot theo CONTRACT /api/gri/current */
export interface GriSnapshot {
  gri: number | null;
  ts: string | null;
  source?: string;
  threshold?: number;
  /** Ngày phiên GRI (yyyy-mm-dd) — UI hiển thị "GRI phiên {date}" */
  date?: string;
  /** B3-N43 L2: nhãn độ tươi — true khi phiên GRI cũ >3 phiên tới hôm nay
   * HOẶC 1 trụ có đầu vào cũ hơn phiên chấm >3 phiên */
  stale?: boolean;
  /** Số phiên cũ nhất đang tính (max các gap) */
  staleDays?: number;
  /** Trụ nào đang cũ: "gri" (phiên chấm) / "market" / "macro" / "sentiment" */
  stalePillars?: string[];
  /** B3-N44 L3: cấu hình model đang chạy — nhãn UI lấy TỪ ĐÂY (không gõ tay) */
  model?: { label: string; f1: number; f1Source: string };
}

/** Ngưỡng stale: >3 phiên giao dịch (spec Bộ L L2) */
export const GRI_STALE_SESSIONS = 3;

/** B3-N47 L2b — grace NĂM cho trụ tần suất năm (CPI World Bank công bố
 * trễ): stale khi asofYear < sessionYear − 1 − CPI_YEAR_GRACE. */
export const CPI_YEAR_GRACE = 1;

/** Format năm-only ('YYYY') — trụ tần suất NĂM (CPI) */
const CPI_YEAR_RE = /^\d{4}$/;

/** Tính stale/staleDays/stalePillars cho 1 row gri_daily (pure). today
 * truyền vào được (test). Đầu vào thiếu (inputs_* undefined) → trụ đó
 * KHÔNG tính stale (chưa ghi metadata cũ — không bịa). */
export function computeGriStaleness(
  row: Pick<GriDailyRow, "date" | "inputs_market" | "inputs_macro" | "inputs_sentiment">,
  todayIso: string,
): { stale: boolean; staleDays: number; stalePillars: string[] } {
  const pillars: Array<[string, string | undefined]> = [
    ["market", row.inputs_market],
    ["macro", row.inputs_macro],
    ["sentiment", row.inputs_sentiment],
  ];
  const stalePillars: string[] = [];
  let staleDays = countTradingDays(row.date, todayIso);
  if (staleDays > GRI_STALE_SESSIONS) stalePillars.push("gri");
  for (const [name, asof] of pillars) {
    if (!asof) continue;
    // B3-N47 L2b: phân biệt TẦN SUẤT nguồn theo trụ:
    //  - trụ NĂM (CPI World Bank — inputs_* chỉ có năm 'YYYY'): World Bank
    //    công bố trễ → thiếu năm hiện hành là bình thường; chỉ STALE khi
    //    thiếu cả năm trước với grace thêm CPI_YEAR_GRACE năm
    //    (asof < sessionYear − 1 − CPI_YEAR_GRACE). staleDays tính theo NĂM.
    //  - trụ NGÀY (market/sentiment): giữ ngưỡng >3 phiên (B3-N43).
    if (CPI_YEAR_RE.test(asof)) {
      const sessionYear = Number(row.date.slice(0, 4));
      const gapYears = sessionYear - Number(asof);
      if (gapYears > 1 + CPI_YEAR_GRACE) {
        stalePillars.push(name);
        if (gapYears > staleDays) staleDays = gapYears;
      }
    } else {
      const gap = countTradingDays(asof, row.date);
      if (gap > GRI_STALE_SESSIONS) {
        stalePillars.push(name);
        if (gap > staleDays) staleDays = gap;
      }
    }
  }
  return { stale: stalePillars.length > 0, staleDays, stalePillars };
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

  // B3-N44 L3: factor 1 HÀM CHUNG với runGriBacktest (parity — gộp CPI Vĩ mô
  // đúng pattern B2-N15; hết 2 đường chấm factor tách rời).
  const factors = buildGriFactors(priceData, "VNINDEX");

  // Bộ trọng số chính thức — cùng nguồn GRI_MODEL với nhãn UI (L3)
  const weights = officialGriWeights();

  const scored = scoreDaily(factors, weights);
  if (scored.length === 0) return null;
  const latest = scored[scored.length - 1];

  // Component riêng từng trụ có data (scoreDaily đã clamps tổng 0–100)
  const marketRaw = factors.market.get(latest.date) ?? 50;
  const macroRaw = factors.macro.get(latest.date) ?? 50;
  // B3-N23: sentiment component từ sentiment_scored.csv (TB score tin ngày
  // phiên; không có tin ngày đó → ffill ngày gần nhất ≤7 ngày; không có gì → 0)
  const sentimentComponent = await computeSentimentComponent(dataDir, latest.date);
  // B3-N43 L2: inputs_asof THEO TRỤ — ngày đầu vào CŨ NHẤT của mỗi trụ
  // (1 series đứng → cả trụ đánh dấu cũ; nhãn độ tươi UI dựa vào đây)
  const inputsMarket = oldestInputDate(priceData, [
    "VNINDEX",
    "VN30",
    "GSPC",
    "DJI",
    "IXIC",
  ]);
  // B3-N44 L3: trụ Vĩ mô gồm CPI (đã gộp factor) → inputs_asof tính cả CPI
  const inputsMacro = oldestInputDate(priceData, [...MACRO_TICKERS, ...CPI_TICKERS]);
  const inputsSentiment = await readSentimentAsof(dataDir);
  const row: GriDailyRow = {
    date: latest.date,
    gri: latest.gri,
    market_component: Math.round(marketRaw * weights.market) / 100,
    macro_component: Math.round(macroRaw * weights.macro) / 100,
    sentiment_component: sentimentComponent,
    ...(inputsMarket ? { inputs_market: inputsMarket } : {}),
    ...(inputsMacro ? { inputs_macro: inputsMacro } : {}),
    ...(inputsSentiment ? { inputs_sentiment: inputsSentiment } : {}),
  };

  // Idempotent: bỏ dòng cũ cùng date rồi append dòng mới (giữ sentiment
  // component cũ của các dòng chưa có cột mới — undefined → không ghi)
  const existing = await readGriRows(outFile).catch(() => []);
  const kept = existing.filter((r) => r.date !== row.date);
  const hasNewCol =
    row.sentiment_component !== undefined ||
    existing.some((r) => r.sentiment_component !== undefined);
  const hasInputs =
    row.inputs_market !== undefined ||
    row.inputs_macro !== undefined ||
    row.inputs_sentiment !== undefined ||
    existing.some(
      (r) => r.inputs_market !== undefined || r.inputs_macro !== undefined,
    );
  const header = [
    "date",
    "gri",
    "market_component",
    "macro_component",
    ...(hasNewCol ? ["sentiment_component"] : []),
    ...(hasInputs
      ? ["inputs_market", "inputs_macro", "inputs_sentiment"]
      : []),
  ].join(",");
  const lines = [header];
  for (const r of [...kept, row]) {
    const base = `${r.date},${r.gri},${r.market_component},${r.macro_component}`;
    const parts = [base];
    if (hasNewCol) parts.push(r.sentiment_component !== undefined ? String(r.sentiment_component) : "");
    if (hasInputs)
      parts.push(
        r.inputs_market ?? "",
        r.inputs_macro ?? "",
        r.inputs_sentiment ?? "",
      );
    lines.push(parts.join(","));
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

/** B3-N43 L2: ngày tin CŨ NHẤT đang dùng cho trụ Tâm lý — max date trong
 * sentiment_scored.csv (component ffill ≤7 ngày → asof = ngày tin gần nhất). */
async function readSentimentAsof(dataDir: string): Promise<string | null> {
  try {
    const raw = await fs.readFile(join(dataDir, "sentiment_scored.csv"), "utf-8");
    const lines = raw.trim().split("\n");
    let max: string | null = null;
    for (let i = 1; i < lines.length; i++) {
      const date = lines[i]?.split(",")[0]?.trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        if (max === null || date > max) max = date;
      }
    }
    return max;
  } catch {
    return null;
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
    const row: GriDailyRow = {
      date,
      gri,
      market_component: Number(cols[2]) || 0,
      macro_component: Number(cols[3]) || 0,
    };
    // B3-N43 L2: cột inputs_* (có thể thiếu ở file cũ — vị trí 5/6/7 khi có
    // sentiment_component; header chi phối — parse theo vị trí cột date+4..)
    if (cols.length >= 8) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(cols[5]?.trim() ?? "")) row.inputs_market = cols[5].trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(cols[6]?.trim() ?? "")) row.inputs_macro = cols[6].trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(cols[7]?.trim() ?? "")) row.inputs_sentiment = cols[7].trim();
    }
    rows.push(row);
  }
  return rows;
}

/**
 * Đọc snapshot GRI mới nhất từ dataDir → theo CONTRACT.
 * File thiếu/hỏng/rỗng → { gri: null, ts: null } (không lỗi).
 */
export async function readGriSnapshot(
  dataDirInput?: string,
  todayIso?: string,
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
  const staleness = computeGriStaleness(
    latest,
    todayIso ?? new Date().toISOString().slice(0, 10),
  );
  return {
    gri: latest.gri,
    ts: new Date(mtimeMs).toISOString(),
    source: `gri_daily.csv — engine ${GRI_MODEL.weightsLabel} (B2-N10), ngưỡng ${GRI_THRESHOLD} (R16)`,
    threshold: GRI_THRESHOLD,
    date: latest.date,
    ...staleness,
    model: { label: GRI_MODEL.weightsLabel, f1: GRI_MODEL.f1, f1Source: GRI_MODEL.f1Source },
  };
}

// Cache in-memory 5 phút cho route
let cache: { at: number; snapshot: GriSnapshot } | null = null;

/** Xoá cache route (test dùng fixture khác nhau; deploy không cần) */
export function resetGriCache(): void {
  cache = null;
}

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

export function registerGriRoutes(app: FastifyInstance, dataDir?: string): void {
  app.get("/api/gri/current", async () => {
    if (cache && Date.now() - cache.at < CACHE_TTL_MS) {
      return cache.snapshot;
    }
    const snapshot = await readGriSnapshot(dataDir);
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
