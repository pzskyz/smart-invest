// Backtest trọng số GRI khớp sụt giảm thật (B2-N10 / R16).
//
// Pipeline thuần TypeScript (không DB): chấm GRI mỗi phiên theo bộ trọng số ứng
// viên, đo precision/recall của cảnh báo so với ground truth "sụt giảm ≥10%/30
// ngày" trên VN-Index + S&P 500, cửa sổ cuộn 90 ngày.
//
// Mệnh đề ngoại lệ R16: trụ Sentiment + Geopolitical = 0 (chưa dữ liệu riêng —
// cập nhật khi R14/R17 xong). VIX vẫn nằm trong pool chỉ số dùng cho trụ Market
// / Macro (is the VIX vừa là sentiment proxy, vừa là chỉ số thị trường Mỹ,
// nên được dùng cùng pool).
//
// KHÔNG lookahead: mỗi factor tại t chỉ dùng data ≤ t (rolling window cutoff
// đúng tại t). Test griBacktest_noLookahead chứng minh bằng input nhân tạo.

import type { PriceSeries } from "@smart-invest/shared";

// ── Types ──────────────────────────────────────────────────

/** Bộ trọng số 5 trụ GRI (tổng = 100). */
export interface GriWeights {
  market: number; // thị trường chứng khoán
  macro: number; // vĩ mô (DXY, dầu, vàng, yield, copper)
  geopolitical: number; // địa chính trị (mệnh đề R16 = 0)
  sentiment: number; // tâm lý (mệnh đề R16 = 0)
  credit: number; // tín dụng (chưa data → 0)
  label: string;
}

/** Ngưỡng cảnh báo GRI: 26 ( nhỏ), 51 (vừa), 76 (cao). */
export const GRI_THRESHOLDS = {
  low: 26,
  mid: 51,
  high: 76,
} as const;

/** Bảng kết quả 1 run. */
export interface GriBacktestRow {
  weights: string; // label bộ trọng số
  threshold: number; // ngưỡng GRI
  precision: number; // TP / (TP + FP)
  recall: number; // TP / (TP + FN)
  f1: number; // 2PR/(P+R)
  alerts: number; // số cảnh báo (GRI > threshold)
  events: number; // số đợt sụt giảm thật
}

export interface GriBacktestResult {
  rows: GriBacktestRow[];
  /** Số phiên đã chấm GRI (overlap các chuỗi). */
  scoredDays: number;
  /** Ground-truth sụt giảm trên range. */
  dateRange: { from: string; to: string };
}

// ── Bộ trọng số ứng viên (≥3) ───────────────────────────────

export const CANDIDATE_WEIGHTS: GriWeights[] = [
  {
    label: "khởi điểm 35/25/10/10/10",
    market: 35,
    macro: 25,
    geopolitical: 10,
    sentiment: 10,
    credit: 10,
  },
  {
    label: "3-trụ MVP 43,75/31,25/25/0/0",
    market: 43.75,
    macro: 31.25,
    geopolitical: 0,
    sentiment: 0,
    credit: 25,
  },
  {
    // B2-N15: bộ macro tăng weight — thử nghiệm lần đầu chấm trụ Vĩ mô có
    // CPI thật (World Bank ffill). Market + Macro = 80, credit 20.
    label: "macro tăng 40/40/0/0/20",
    market: 40,
    macro: 40,
    geopolitical: 0,
    sentiment: 0,
    credit: 20,
  },
  {
    label: "100% market (sanity baseline)",
    market: 100,
    macro: 0,
    geopolitical: 0,
    sentiment: 0,
    credit: 0,
  },
];

// ── B3-N44 L3 — cấu hình GRI production ĐANG CHẠY (1 nguồn sự thật) ─────
// UI nhãn "đã backtest (f1=...)" lấy TỪ ĐÂY qua /api/gri/current — KHÔNG
// gõ tay số f1 trong apps/web. f1 là số backtest plan v0.6 (B2-N15, CPI
// Macro) của bộ trọng số này — số cố định, KHÔNG tự tính lại runtime.
export interface GriModelConfig {
  weightsLabel: string;
  weights: GriWeights;
  /** f1 backtest plan v0.6 (B2-N15 — CPI Macro) ngưỡng 26 */
  f1: number;
  /** Nguồn số f1 — hiển thị kèm nhãn */
  f1Source: string;
}

export const GRI_MODEL: GriModelConfig = {
  weightsLabel: "3-trụ MVP 43,75/31,25/25/0/0",
  weights:
    CANDIDATE_WEIGHTS.find((w) => w.label === "3-trụ MVP 43,75/31,25/25/0/0") ??
    CANDIDATE_WEIGHTS[0],
  f1: 0.75,
  f1Source: "backtest plan v0.6 (B2-N15 — CPI Macro), ngưỡng 26, dataset 2020-2025",
};

/** Bộ trọng số chính thức đang chạy — runGriDaily + backtest cùng nguồn */
export function officialGriWeights(): GriWeights {
  return GRI_MODEL.weights;
}

// ── Pipeline ──────────────────────────────────────────────

const ROLL_WINDOW = 63; // ~3 tháng phiên (rolling mean/std, cutoff tại t)
const DROP_THRESHOLD_PCT = 0.10; // sụt giảm ≥10%
const DROP_HORIZON_DAYS = 30; // trong 30 phiên
const ALERT_WINDOW_DAYS = 90; // cửa sổ cảnh báo trước mỗi lần sụt

// Mapping ticker → trụ. VIX thuộc pool Market (chỉ số thị trường Mỹ).
export const MARKET_TICKERS = ["VNINDEX", "VN30", "GSPC", "DJI", "IXIC"];
export const MACRO_TICKERS = ["DXY", "GC=F", "WTI", "BZ", "HG", "TNX", "IRX"];
// B2-N15: CPI VN + Mỹ (World Bank, annual %YoY — B2-N12) vào pool Vĩ mô.
// Chuỗi annual → daily bằng ffill; z-score rolling cutoff tại t (không lookahead).
export const CPI_TICKERS = ["CPI_USA", "CPI_VNM"];
// VIX xếp vào Market pool (chỉ số thị trường Mỹ) — không phải trụ Sentiment,
// đúng mệnh đề R16 "trụ Sentiment = 0".
const SENTIMENT_TICKERS: string[] = [];
const GEOPOLITICAL_TICKERS: string[] = [];
const CREDIT_TICKERS: string[] = [];

// ── B3-N43 L1 — hằng số ticker refresh Yahoo (NGUỒN CHUNG) ──────────────
// fetch-yahoo-extra.ts import YAHOO_REFRESH_TARGETS từ ĐÂY (KHÔNG giữ 2
// danh sách tách rời — test khẳng định script không còn hardcode riêng).
// Phủ 12 target Yahoo: 11 ticker giá engine dùng (Market/Macro trừ VNINDEX/
// VN30 — nguồn FireAnt/CafeF) + USDVND (totalVND B3-N32 dùng tỷ giá này).
// VNINDEX/VN30/CPI refresh qua nguồn khác (fetch-fireant/fetch-sentiment/
// fetch-worldbank-cpi) — KHÔNG thuộc Yahoo list.
export interface YahooRefreshTarget {
  /** Ticker Yahoo URL-encoded cho chart API */
  quote: string;
  /** File CSV đích trong research/data */
  file: string;
  /** Ticker cột CSV (khớp loadCsvDir + MARKET/MACRO_TICKERS) */
  ticker: string;
}

export const YAHOO_REFRESH_TARGETS: YahooRefreshTarget[] = [
  { quote: "USDVND%3DX", file: "usdvnd.csv", ticker: "USDVND" },
  { quote: "%5EGSPC", file: "sp500.csv", ticker: "GSPC" },
  { quote: "%5EDJI", file: "dow_jones.csv", ticker: "DJI" },
  { quote: "%5EIXIC", file: "nasdaq.csv", ticker: "IXIC" },
  { quote: "%5EVIX", file: "vix.csv", ticker: "VIX" },
  { quote: "DX-Y.NYB", file: "dxy.csv", ticker: "DXY" },
  { quote: "GC%3DF", file: "gold_gc.csv", ticker: "GC=F" },
  { quote: "CL%3DF", file: "wti_cl.csv", ticker: "WTI" },
  { quote: "BZ%3DF", file: "brent_bz.csv", ticker: "BZ" },
  { quote: "HG%3DF", file: "copper_hg.csv", ticker: "HG" },
  { quote: "%5ETNX", file: "treasury_10y.csv", ticker: "TNX" },
  { quote: "%5EIRX", file: "t_bill_13w.csv", ticker: "IRX" },
  // K1a bước 0: BTC-USD (Yahoo, 7 ngày/tuần) → btc_usd.csv — nguồn đo lớp crypto của J2/K1 (5 năm).
  // KHÔNG ghi crypto_btc.csv (CoinGecko, fetch-coingecko-history.ts) — 2 file khác nguồn, cùng ticker BTC.
  { quote: "BTC-USD", file: "btc_usd.csv", ticker: "BTC" },
];

/** Ticker giá engine (MARKET + MACRO) có refresh qua Yahoo — VNINDEX/VN30
 * nguồn VN riêng nên không bắt buộc trong list Yahoo. */
export const YAHOO_ENGINE_TICKERS = ["GSPC", "DJI", "IXIC", "DXY", "GC=F", "WTI", "BZ", "HG", "TNX", "IRX"];

/** Ngày cuối (max cột date, dòng data) của nội dung CSV — helper freshness */
export function lastCsvDate(csvContent: string): string | null {
  const lines = csvContent.trim().split("\n");
  let last: string | null = null;
  for (let i = 1; i < lines.length; i++) {
    const d = lines[i]?.split(",")[0]?.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      if (last === null || d > last) last = d;
    }
  }
  return last;
}

/** B3-N43 L1 — WARN khi refresh KHÔNG tiến (bắt lỗi im lặng kiểu E2: script
 * chạy OK hằng ngày nhưng dữ liệu đứng vì P2 hardcode). Trả về chuỗi WARN
 * hoặc null nếu tiến bình thường. */
export function refreshProgressWarning(
  file: string,
  oldCsv: string | null,
  newCsv: string,
): string | null {
  const newLast = lastCsvDate(newCsv);
  if (!newLast) return null;
  const oldLast = oldCsv ? lastCsvDate(oldCsv) : null;
  if (oldLast && oldLast >= newLast) {
    return `WARN: ${file} ngày cuối ${newLast} KHÔNG tiến (trước đó ${oldLast}) — dữ liệu có thể đứng, kiểm tra period2/range nguồn.`;
  }
  return null;
}

/**
 * Tính z-score chuẩn hoá của mảng giá trị, dùng rolling window cutoff tại từng
 * điểm (KHÔNG lookahead): z[t] = (x[t] - mean(x[t-w..t])) / std(x[t-w..t]).
 * Trả về factor 0–100 = clamp(50 + z × 25). Nếu std = 0 → factor = 50.
 */
function rollingZFactor(values: number[], window: number): number[] {
  const out = new Array<number>(values.length).fill(50);
  for (let i = 0; i < values.length; i++) {
    const start = Math.max(0, i - window + 1);
    const slice = values.slice(start, i + 1);
    if (slice.length < 2) {
      out[i] = 50;
      continue;
    }
    const mean = slice.reduce((s, v) => s + v, 0) / slice.length;
    let varSum = 0;
    for (const v of slice) varSum += (v - mean) ** 2;
    const std = Math.sqrt(varSum / slice.length);
    const z = std > 0 ? (values[i] - mean) / std : 0;
    out[i] = Math.min(100, Math.max(0, 50 + z * 25));
  }
  return out;
}

/**
 * Tính factor 0–100 của một trụ cho mỗi phiên: dùng daily return (thay đổi %
 * close) từ các chuỗi thuộc trụ, chuẩn hoá z-score magnitude (độ biến động ≈
 * rủi ro). Factor = trung bình rolling z-factor trên các chuỗi thuộc trụ.
 *
 * Chú ý: dùng |return|? Không — cho Market khoảng trừ biến (âm mạnh = đột biến
 * rủi ro) ta dùng z-score của -return (return âm → z dương → factor cao).
 * Cách này xác định sự kiện đột biến vô hướng đúng hướng.
 *
 * Exported để test không-lookahead (so sánh factor tại t giữa 2 dataset).
 */
export function factorForPillar(series: Map<string, PriceSeries>, tickers: string[]): Map<string, number> {
  const perDate = new Map<string, number[]>();
  for (const t of tickers) {
    const s = series.get(t);
    if (!s) continue;
    // daily returns (theo %) đã sort ascending.
    const rets: number[] = [];
    const dates: string[] = [];
    for (let i = 1; i < s.rows.length; i++) {
      const prev = s.rows[i - 1].close;
      const cur = s.rows[i].close;
      if (prev > 0) {
        rets.push((cur - prev) / prev);
        dates.push(s.rows[i].date);
      }
    }
    if (rets.length === 0) continue;
    // z-score của -return: return âm → z dương → factor lớn (=rủi ro cao).
    const z = rollingZFactor(rets.map((r) => -r), ROLL_WINDOW);
    for (let i = 0; i < dates.length; i++) {
      const arr = perDate.get(dates[i]) ?? [];
      arr.push(z[i]);
      perDate.set(dates[i], arr);
    }
  }
  const out = new Map<string, number>();
  for (const [date, arr] of perDate) {
    out.set(date, arr.reduce((s, v) => s + v, 0) / arr.length);
  }
  return out;
}

/**
 * B2-N15: factor Vĩ mô từ CPI (World Bank, annual %YoY).
 * Chuỗi annual → daily bằng ffill lên lưới `dates` (giá trị giữ nguyên đến kỳ
 * công bố kế tiếp); z-score rolling cutoff tại t (KHÔNG lookahead) của LEVEL
 * (CPI cao hơn trung bình gần đây → rủi ro ↑ → factor cao — khác chuỗi giá
 * vốn dùng -return vì giá giảm = rủi ro).
 * Trả Map<date, factor>; không có CPI trong dataset → Map rỗng.
 */
export function cpiFactorForDates(
  serieses: Map<string, PriceSeries>,
  dates: string[],
): Map<string, number> {
  // Gom CPI levels theo date (các ticker CPI chồng nhau thì lấy trung bình).
  const levels = new Map<string, number[]>();
  for (const t of CPI_TICKERS) {
    const s = serieses.get(t);
    if (!s) continue;
    for (const row of s.rows) {
      if (!Number.isFinite(row.close)) continue;
      const arr = levels.get(row.date) ?? [];
      arr.push(row.close);
      levels.set(row.date, arr);
    }
  }
  if (levels.size === 0) return new Map();

  // ffill lên lưới dates (đã sort ascending) — bỏ đoạn trước quan sát đầu.
  const ffilled: number[] = [];
  const ffDates: string[] = [];
  let last: number | null = null;
  for (const date of dates) {
    const arr = levels.get(date);
    if (arr !== undefined) {
      last = arr.reduce((s, v) => s + v, 0) / arr.length;
    }
    if (last === null) continue;
    ffilled.push(last);
    ffDates.push(date);
  }
  if (ffilled.length === 0) return new Map();

  // z-score của LEVEL (không âm đảo — CPI cao = rủi ro cao).
  const z = rollingZFactor(ffilled, ROLL_WINDOW);
  const out = new Map<string, number>();
  for (let i = 0; i < ffDates.length; i++) out.set(ffDates[i], z[i]);
  return out;
}

/**
 * Tìm các đợt sụt giảm thật trên 1 chuỗi tài sản reference: tại ngày t, nếu
 * close(t+horizon) / close(t) - 1 <= -DROP_THRESHOLD_PCT thì đánh dấu t là ngày
 * "sụt giảm bắt đầu" (ground-truth event).
 */
function findDropEvents(s: PriceSeries, horizon: number, threshold: number): string[] {
  const events: string[] = [];
  for (let i = 0; i + horizon < s.rows.length; i++) {
    const cur = s.rows[i].close;
    const fut = s.rows[i + horizon].close;
    if (cur > 0 && (fut - cur) / cur <= -threshold) {
      events.push(s.rows[i].date);
    }
  }
  return events;
}

/**
 * Mỗi ngày t với GRI > threshold được tính là 1 cảnh báo. Cảnh báo đúng (TP)
 * nếu có ≥1 sự kiện sụt giảm thật trong [t, t + ALERT_WINDOW]. Cảnh báo sai
 * (FP) nếu không có sự kiện. Sự kiện bị bỏ sót (FN) = không cảnh báo nào trong
 * [event - ALERT_WINDOW, event]. Precision/Recall/F1 trên toàn mẫu.
 */
function evaluate(
  dates: string[],
  gri: number[],
  threshold: number,
  eventDates: string[],
): { precision: number; recall: number; f1: number; alerts: number; events: number; fp: number; fn: number } {
  // Băm index theo date cho tra cứu nhanh.
  const dateIdx = new Map<string, number>();
  for (let i = 0; i < dates.length; i++) dateIdx.set(dates[i], i);

  // Nhóm cảnh báo liên tiếp thành 1 cluster (tránh đếm cảnh báo mỗi ngày liên
  // tiếp). Cluster = 1 cảnh báo.
  const alerts: { start: number; end: number }[] = [];
  for (let i = 0; i < dates.length; i++) {
    const above = gri[i] > threshold;
    const inCluster = alerts.length > 0 && alerts[alerts.length - 1].end === i - 1;
    if (above && inCluster) {
      alerts[alerts.length - 1].end = i;
    } else if (above) {
      alerts.push({ start: i, end: i });
    }
  }

  // Sự kiện "sụt giảm thực": nếu nhiều sự kiện gần nhau (< 30 phiên) gom 1.
  const sortedEvents = [...eventDates].sort();
  const clusters: number[] = []; // index của ngày sự kiện đầu mỗi cluster
  let lastIdx = -Infinity;
  for (const d of sortedEvents) {
    const idx = dateIdx.get(d);
    if (idx === undefined) continue;
    if (idx - lastIdx >= DROP_HORIZON_DAYS) clusters.push(idx);
    lastIdx = idx;
  }

  // TP/FP cho cảnh báo: cảnh báo tại [start, end], đúng nếu có event trong
  // [start, end + ALERT_WINDOW_DAYS].
  let tp = 0;
  for (const a of alerts) {
    const winEnd = Math.min(dates.length - 1, a.end + ALERT_WINDOW_DAYS);
    const hit = clusters.some((c) => c >= a.start && c <= winEnd);
    if (hit) tp++;
  }

  // Recall: mỗi cluster sự kiện có cảnh báo nào trước (trong
  // [c - ALERT_WINDOW_DAYS, c])?
  let detected = 0;
  for (const c of clusters) {
    const winStart = Math.max(0, c - ALERT_WINDOW_DAYS);
    const hit = alerts.some((a) => a.start <= c && a.end >= winStart);
    if (hit) detected++;
  }

  const precision = alerts.length > 0 ? tp / alerts.length : 0;
  const recall = clusters.length > 0 ? detected / clusters.length : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const fp = alerts.length - tp;
  const fn = clusters.length - detected;
  return { precision, recall, f1, alerts: alerts.length, events: clusters.length, fp, fn };
}

/**
 * Chấm GRI hằng ngày cho bộ trọng số, trên union dates có dữ liệu.
 * Trả về mảng {date, gri} đã sort ascending.
 *
 * Exported để test không-lookahead (so sánh GRI tại t giữa 2 dataset).
 */
export function scoreDaily(
  factors: { market: Map<string, number>; macro: Map<string, number>; sentiment: Map<string, number>; geopolitical: Map<string, number>; credit: Map<string, number> },
  weights: GriWeights,
): { date: string; gri: number }[] {
  // Union dates có mặt trên ít nhất trụ Market (vì Market là trụ bắt buộc).
  const dates = [...factors.market.keys()].sort();
  const out: { date: string; gri: number }[] = [];
  for (const date of dates) {
    const m = factors.market.get(date) ?? 50;
    const ma = factors.macro.get(date) ?? 50;
    const se = factors.sentiment.get(date) ?? 50;
    const ge = factors.geopolitical.get(date) ?? 50;
    const cr = factors.credit.get(date) ?? 50;
    // Trụ = 0 trong trọng số → không đóng góp (factor vô nghĩa).
    const gri =
      (m * weights.market + ma * weights.macro + se * weights.sentiment +
        ge * weights.geopolitical + cr * weights.credit) / 100;
    out.push({ date, gri: Math.min(100, Math.max(0, gri)) });
  }
  return out;
}

/** Tập factor 5 trụ cho 1 dataset (B3-N44 L3 — CHUNG cho backtest + daily) */
export interface GriFactorSet {
  market: Map<string, number>;
  macro: Map<string, number>;
  sentiment: Map<string, number>;
  geopolitical: Map<string, number>;
  credit: Map<string, number>;
}

/**
 * B3-N44 L3 — buildGriFactors: HÀM CHUNG duy nhất tính factor 5 trụ.
 *
 * runGriBacktest (backtest 5 năm) VÀ runGriDaily (production chấm hằng
 * ngày) CÙNG gọi hàm này — hết 2 đường chấm factor tách rời (bằng chứng E4:
 * backtest gộp CPI Vĩ mô nhưng daily không → số hiển thị là cấu hình khác).
 *
 * CPI World Bank ffill không-lookahead đúng pattern B2-N15: trung bình với
 * factor giá theo ngày có mặt; ngày chỉ có CPI → CPI; dataset không CPI →
 * macro giữ nguyên (backward compatible B2-N10).
 *
 * Lưới ngày = ref rows (referenceAsset) khi có — khớp hành vi B2-N15;
 * không ref → union dates trụ Market.
 */
export function buildGriFactors(
  serieses: Map<string, PriceSeries>,
  referenceAsset?: string,
): GriFactorSet {
  const factors: GriFactorSet = {
    market: factorForPillar(serieses, MARKET_TICKERS),
    macro: factorForPillar(serieses, MACRO_TICKERS),
    sentiment: factorForPillar(serieses, SENTIMENT_TICKERS),
    geopolitical: factorForPillar(serieses, GEOPOLITICAL_TICKERS),
    credit: factorForPillar(serieses, CREDIT_TICKERS),
  };

  const ref = referenceAsset ? serieses.get(referenceAsset) : undefined;
  const dateGrid = ref
    ? ref.rows.map((r) => r.date) // đã sort ascending (csv-loader)
    : [...factors.market.keys()].sort();
  const cpi = cpiFactorForDates(serieses, dateGrid);
  if (cpi.size > 0) {
    const merged = new Map<string, number>();
    for (const [date, pv] of factors.macro) {
      const cv = cpi.get(date);
      merged.set(date, cv === undefined ? pv : (pv + cv) / 2);
    }
    for (const [date, cv] of cpi) {
      if (!merged.has(date)) merged.set(date, cv);
    }
    factors.macro = merged;
  }
  return factors;
}

/**
 * Entry point: chạy backtest GRI trên dataset 5 năm.
 *
 * @param serieses map ticker → PriceSeries (load bằng loadCsvDir)
 * @param referenceAsset chuỗi dùng làm ground-truth sụt giảm (VN-Index hoặc S&P500).
 *   Mặc định "VNINDEX" (vnindex.csv FireAnt 1454 phiên).
 * @param weights mảng bộ trọng số ứng viên.
 * @param thresholds ngưỡng cảnh báo.
 */
export function runGriBacktest(
  serieses: Map<string, PriceSeries>,
  referenceAsset = "VNINDEX",
  weights: GriWeights[] = CANDIDATE_WEIGHTS,
  thresholds: number[] = [GRI_THRESHOLDS.low, GRI_THRESHOLDS.mid, GRI_THRESHOLDS.high],
): GriBacktestResult {
  const ref = serieses.get(referenceAsset);
  if (!ref) {
    throw new Error(`referenceAsset "${referenceAsset}" không có trong dataset`);
  }

  // B3-N44 L3: factor 1 HÀM CHUNG với runGriDaily (parity production↔backtest)
  const factors = buildGriFactors(serieses, referenceAsset);

  // Ground truth trên reference asset.
  const eventDates = findDropEvents(ref, DROP_HORIZON_DAYS, DROP_THRESHOLD_PCT);

  const rows: GriBacktestRow[] = [];
  let scoredDays = 0;
  let dateRange = { from: "", to: "" };
  for (const w of weights) {
    const daily = scoreDaily(factors, w);
    if (daily.length === 0) continue;
    if (scoredDays === 0) {
      scoredDays = daily.length;
      dateRange = { from: daily[0].date, to: daily[daily.length - 1].date };
    }
    const dates = daily.map((d) => d.date);
    const gris = daily.map((d) => d.gri);
    for (const threshold of thresholds) {
      const m = evaluate(dates, gris, threshold, eventDates);
      rows.push({
        weights: w.label,
        threshold,
        precision: m.precision,
        recall: m.recall,
        f1: m.f1,
        alerts: m.alerts,
        events: m.events,
      });
    }
  }
  return { rows, scoredDays, dateRange };
}

// ── CLI entry (chạy: npx tsx packages/backtest/src/gri-backtest.ts) ──

// f1 cũ từ backtest B2-N10 (commit 50b48d0, dataset cũ chưa có CPI) — dùng so
// sánh f1 cũ vs mới trong CLI. Số cố định, KHÔNG tự tính lại (không chép số
// chạy nội bộ khác).
const OLD_F1: Record<string, Record<number, number>> = {
  "khởi điểm 35/25/10/10/10": { 26: 0.545, 51: 0.336, 76: 0.0 },
  "3-trụ MVP 43,75/31,25/25/0/0": { 26: 0.6, 51: 0.339, 76: 0.111 },
  "100% market (sanity baseline)": { 26: 0.452, 51: 0.349, 76: 0.322 },
};

async function main() {
  const { loadCsvDir, findResearchDataDir } = await import("./csv-loader.js");
  const here = fileURLToPath(import.meta.url);
  const dataDir = await findResearchDataDir(here);
  // Chỉ nạp các chuỗi giá (price series) dùng cho factor pool — bỏ event/geopolitical
  // (header khác: date,event,category,... không phải price CSV). B2-N15: + CPI.
  const priceFiles = [
    "vnindex.csv", "vn30.csv", "vn30-etf-proxy.csv",
    "sp500.csv", "dow_jones.csv", "nasdaq.csv",
    "vix.csv", "dxy.csv", "gold_gc.csv",
    "wti_cl.csv", "brent_bz.csv", "copper_hg.csv",
    "treasury_10y.csv", "t_bill_13w.csv",
    "usdvnd.csv", "btc_usd.csv",
    "cpi_usa.csv", "cpi_vietnam.csv",
  ];
  const serieses = await loadCsvDir(dataDir, priceFiles);
  const result = runGriBacktest(serieses);

  // Bảng ASCII đẹp.
  const fmt = (n: number, d = 3) => n.toFixed(d);
  console.log(`GRI backtest — ${result.scoredDays} phiên, ${result.dateRange.from} → ${result.dateRange.to}`);
  console.log("weights | thresh | precision | recall | f1_mới | f1_cũ(B2-N10) | delta | alerts | events");
  console.log("-".repeat(100));
  for (const r of result.rows) {
    const oldF1 = OLD_F1[r.weights]?.[r.threshold];
    const oldStr = oldF1 === undefined ? "   —  " : fmt(oldF1).padStart(6);
    const delta = oldF1 === undefined ? "  —  " : fmt(r.f1 - oldF1, 3).padStart(6);
    console.log(
      [
        r.weights.padEnd(28),
        String(r.threshold).padStart(5),
        fmt(r.precision).padStart(9),
        fmt(r.recall).padStart(7),
        fmt(r.f1).padStart(6),
        oldStr,
        delta,
        String(r.alerts).padStart(6),
        String(r.events).padStart(7),
      ].join(" | "),
    );
  }
  console.log("\nLưu ý: backtest 2020-2025, K HÔNG đảm bảo tương lai. B2-N15: trụ Macro lần đầu có CPI VN/Mỹ (World Bank annual ffill). Mệnh đề ngoại lệ R16: trụ Sentiment + Geopolitical = 0 (chưa data, cập nhật khi R14/R17 xong).");
}

// Chạy CLI khi execute trực tiếp (ESM: so sánh import.meta.url với argv[1]).
import { fileURLToPath } from "node:url";
const isMain =
  typeof process !== "undefined" &&
  process.argv[1] !== undefined &&
  fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  void main();
}
