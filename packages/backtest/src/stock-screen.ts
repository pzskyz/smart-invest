/**
 * K3 — Lọc VN30 theo hồ sơ (D2-lite). Engine THUẦN (không I/O mạng/DB).
 *
 * Với mỗi mã trong vũ trụ VN30, đo trên giá ĐÃ ĐIỀU CHỈNH (adj_close) trong cửa sổ 3 năm gần nhất:
 *   - biến động năm (độ lệch chuẩn lợi suất ngày × √252)
 *   - sụt giảm sâu nhất (đỉnh → đáy)
 *   - beta so với chỉ số VN30 (cov/var trên các ngày trùng nhau)
 *   - lợi suất 12 tháng tệ nhất (cửa sổ trượt 252 phiên)
 *   - thanh khoản: giá trị khớp lệnh TRUNG VỊ 60 phiên gần nhất (VND)
 * rồi so với NGƯỠNG CỦA HỒ SƠ người dùng (bậc J1 + câu trả lời) → nhãn "trong / vượt ngưỡng hồ sơ"
 * kèm lý do có số. KHÔNG xếp hạng, KHÔNG tín hiệu mua/bán, KHÔNG giá mục tiêu: danh sách luôn
 * theo thứ tự mã A→Z; trùng ngành với phần cổ phiếu đang có chỉ là LƯU Ý (không đổi nhãn).
 */
import type { InvestorBandId } from "./investor-profile.js";
import { INVESTOR_PROFILE_BANDS } from "./investor-profile.js";
import { DRAWDOWN_LIMITS, SHORT_HORIZON_WORST_YEAR, type FitProfile } from "./channel-fit.js";

export const SCREEN_LOOKBACK_SESSIONS = 756; // ~3 năm
export const SCREEN_MIN_SESSIONS = 240; // < ~1 năm → chưa đủ dữ liệu
export const LIQUIDITY_WINDOW = 60;
/** Thanh khoản tối thiểu (VND/phiên, trung vị 60 phiên) — cần rút tiền thường xuyên → ngưỡng cao hơn */
export const LIQUIDITY_MIN_VND = 20_000_000_000;
export const LIQUIDITY_MIN_VND_NEEDS_CASH = 50_000_000_000;
/** Beta tối đa theo bậc hồ sơ (tham số sản phẩm, công khai) */
export const BETA_LIMITS: Record<InvestorBandId, number> = {
  bao_thu: 0.6,
  than_trong: 0.8,
  can_bang: 1.0,
  tang_truong: 1.2,
  chu_dong: 1.5,
};
/** Ngành đã chiếm ≥ tỷ lệ này trong phần cổ phiếu đang có → lưu ý trùng ngành */
export const SECTOR_OVERLAP_SHARE = 0.4;

export const STOCK_SCREEN_DISCLAIMER =
  "Bộ lọc so đặc tính QUÁ KHỨ của từng mã với ngưỡng hồ sơ của bạn — không xếp hạng, không phải tư vấn đầu tư, không dự báo giá. Kết quả quá khứ không đảm bảo tương lai.";

/** Câu dẫn theo khẩu vị (trung tính — không khuyến nghị) */
export const BAND_SCREEN_GUIDE: Record<InvestorBandId, string> = {
  bao_thu:
    "Khẩu vị Bảo thủ ưu tiên giữ vốn: biến động của cổ phiếu đơn lẻ thường vượt xa ngưỡng sụt giảm 5% của bậc này. Bảng dưới chỉ để tham khảo đặc tính.",
  than_trong:
    "Khẩu vị Thận trọng chấp nhận sụt giảm tối đa khoảng 10%: cổ phiếu đơn lẻ thường dao động mạnh hơn mức này. Bảng dưới chỉ để tham khảo đặc tính.",
  can_bang:
    "Khẩu vị Cân bằng chấp nhận sụt giảm tối đa khoảng 20%: nhiều mã đơn lẻ vượt ngưỡng; các LOẠI kênh đa dạng hoá (xem #/channels) thường gần ngưỡng hơn.",
  tang_truong:
    "Khẩu vị Tăng trưởng: so từng mã với ngưỡng sụt giảm 35%, beta và thanh khoản của bậc; lưu ý mức tập trung ngành với phần cổ phiếu bạn đang có.",
  chu_dong:
    "Khẩu vị Chủ động có ngưỡng rộng, vì vậy phần lớn mã nằm trong ngưỡng — nhãn chỉ so đặc tính quá khứ, không đánh giá chất lượng doanh nghiệp.",
};
/** Bậc hiển thị bảng thu gọn mặc định (cổ phiếu đơn lẻ ngoài khẩu vị chính) */
export const SCREEN_COLLAPSED_BANDS: ReadonlySet<InvestorBandId> = new Set(["bao_thu", "than_trong"]);

export type ScreenLabel = "trong_nguong" | "vuot_nguong" | "chua_du_du_lieu" | "loai_theo_rang_buoc";
export const SCREEN_LABEL_TEXT: Record<ScreenLabel, string> = {
  trong_nguong: "Trong ngưỡng hồ sơ",
  vuot_nguong: "Vượt ngưỡng hồ sơ",
  chua_du_du_lieu: "Chưa đủ dữ liệu",
  loai_theo_rang_buoc: "Loại theo lựa chọn của bạn",
};

export interface UniverseRow {
  symbol: string;
  exchange: string;
  sector: string;
}
export interface StockBar {
  date: string;
  adjClose: number;
  value: number;
  /** Giá đóng cửa chưa điều chỉnh (VND) — hiển thị giá; tính toán dùng adjClose */
  close?: number;
}

export interface StockFundamentals {
  symbol: string;
  asOf: string;
  pe: number | null;
  eps: number | null;
  marketCap: number | null;
  dividendYield: number | null;
  sharesOutstanding: number | null;
  foreignOwnership: number | null;
  salesTtm: number | null;
  netProfitTtm: number | null;
  source: string;
}

export function parseFundamentalsCsv(csv: string): Map<string, StockFundamentals> {
  const { header, rows } = rowsOf(csv);
  const i = (n: string) => header.indexOf(n);
  const v = (r: string[], n: string): number | null => {
    const s = r[i(n)]?.trim();
    const x = s ? Number(s) : NaN;
    return Number.isFinite(x) ? x : null;
  };
  const out = new Map<string, StockFundamentals>();
  for (const r of rows) {
    const sym = r[i("symbol")]?.trim().toUpperCase();
    if (!sym) continue;
    out.set(sym, {
      symbol: sym,
      asOf: r[i("as_of")]?.trim() ?? "",
      pe: v(r, "pe"),
      eps: v(r, "eps"),
      marketCap: v(r, "market_cap"),
      dividendYield: v(r, "dividend_yield"),
      sharesOutstanding: v(r, "shares_outstanding"),
      foreignOwnership: v(r, "foreign_ownership"),
      salesTtm: v(r, "sales_ttm"),
      netProfitTtm: v(r, "net_profit_ttm"),
      source: r[i("source")]?.trim() || "fireant",
    });
  }
  return out;
}

/** Tin có nhắc mã (từ nguyên — "FPT" không khớp "FPTS"); mới → cũ, tối đa limit */
export function headlinesForSymbol(
  csv: string,
  symbol: string,
  limit = 10,
): Array<{ date: string; source: string; headline: string; link: string }> {
  const lines = csv.trim().split(/\r?\n/).slice(1);
  const re = new RegExp(`(^|[^\\p{L}\\p{N}])${symbol.replace(/[^A-Z0-9]/gi, "")}($|[^\\p{L}\\p{N}])`, "u");
  const out: Array<{ date: string; source: string; headline: string; link: string }> = [];
  for (const l of lines) {
    // date,channel,source,"headline",link — headline có thể chứa dấu phẩy trong ngoặc kép
    const m = /^([^,]*),([^,]*),([^,]*),("(?:[^"]|"")*"|[^,]*),(.*)$/.exec(l);
    if (!m) continue;
    const headline = m[4]!.startsWith('"') ? m[4]!.slice(1, -1).replace(/""/g, '"') : m[4]!;
    if (!re.test(headline)) continue;
    out.push({ date: m[1]!, source: m[3]!, headline, link: m[5]! });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
}

export interface StockMeasure {
  sessions: number;
  from: string | null;
  to: string | null;
  volAnn: number | null;
  maxDrawdown: number | null;
  beta: number | null;
  worstYear: number | null;
  liquidityVnd: number | null;
}

export interface ScreenCheck {
  id: "sut_giam" | "bien_dong" | "beta" | "thanh_khoan" | "thoi_han";
  pass: boolean;
  text: string;
}

export interface ScreenItem {
  symbol: string;
  sector: string;
  exchange: string;
  label: ScreenLabel;
  labelText: string;
  checks: ScreenCheck[];
  /** Lưu ý không đổi nhãn (trùng ngành, dữ liệu ngắn…) */
  notes: string[];
  measure: StockMeasure;
  inMyPortfolio: boolean;
}

export interface ScreenResult {
  bandId: InvestorBandId;
  bandLabel: string;
  thresholds: {
    drawdownLimit: number;
    volLimit: number | null;
    betaLimit: number;
    liquidityMinVnd: number;
    shortHorizon: boolean;
  };
  items: ScreenItem[];
  counts: Record<ScreenLabel, number>;
  mySectorShares: Array<{ sector: string; share: number }>;
  /** Câu tóm tắt trung tính (vd không mã nào trong ngưỡng) — null khi không cần */
  summaryNote: string | null;
  /** Câu dẫn theo khẩu vị */
  guide: string;
  /** "collapsed": bảng thu gọn mặc định (bậc thấp / không mã nào trong ngưỡng / ràng buộc loại) */
  defaultView: "table" | "collapsed";
  disclaimer: string;
}

// ── đo ───────────────────────────────────────────────────────

function returns(xs: number[]): number[] {
  const r: number[] = [];
  for (let i = 1; i < xs.length; i++) r.push(xs[i]! / xs[i - 1]! - 1);
  return r;
}
function std(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = xs.reduce((s, x) => s + x, 0) / xs.length;
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
}
function median(xs: number[]): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const k = Math.floor(s.length / 2);
  return s.length % 2 ? s[k]! : (s[k - 1]! + s[k]!) / 2;
}
export function maxDrawdownOf(prices: number[]): number {
  let peak = -Infinity;
  let dd = 0;
  for (const p of prices) {
    if (p > peak) peak = p;
    if (peak > 0) dd = Math.max(dd, 1 - p / peak);
  }
  return dd;
}

/** Đo 1 mã; index = chuỗi đóng cửa VN30 theo ngày (để tính beta). */
export function measureStock(bars: StockBar[], index: Map<string, number>): StockMeasure {
  const sorted = [...bars].filter((b) => b.adjClose > 0).sort((a, b) => a.date.localeCompare(b.date));
  const win = sorted.slice(-SCREEN_LOOKBACK_SESSIONS);
  const base: StockMeasure = {
    sessions: win.length,
    from: win[0]?.date ?? null,
    to: win[win.length - 1]?.date ?? null,
    volAnn: null,
    maxDrawdown: null,
    beta: null,
    worstYear: null,
    liquidityVnd: median(sorted.slice(-LIQUIDITY_WINDOW).map((b) => b.value).filter((v) => v > 0)),
  };
  if (win.length < SCREEN_MIN_SESSIONS) return base;
  const px = win.map((b) => b.adjClose);
  const r = returns(px);
  // beta: lợi suất ngày của mã và chỉ số trên các cặp ngày liên tiếp cùng có dữ liệu
  const rs: number[] = [];
  const ri: number[] = [];
  for (let i = 1; i < win.length; i++) {
    const a = index.get(win[i - 1]!.date);
    const b = index.get(win[i]!.date);
    if (a && b) {
      rs.push(win[i]!.adjClose / win[i - 1]!.adjClose - 1);
      ri.push(b / a - 1);
    }
  }
  let beta: number | null = null;
  if (ri.length >= SCREEN_MIN_SESSIONS) {
    const mi = ri.reduce((s, x) => s + x, 0) / ri.length;
    const ms = rs.reduce((s, x) => s + x, 0) / rs.length;
    let cov = 0;
    let vari = 0;
    for (let k = 0; k < ri.length; k++) {
      cov += (rs[k]! - ms) * (ri[k]! - mi);
      vari += (ri[k]! - mi) ** 2;
    }
    beta = vari > 0 ? cov / vari : null;
  }
  let worstYear: number | null = null;
  for (let i = 252; i < px.length; i++) {
    const y = px[i]! / px[i - 252]! - 1;
    if (worstYear === null || y < worstYear) worstYear = y;
  }
  return { ...base, volAnn: std(r) * Math.sqrt(252), maxDrawdown: maxDrawdownOf(px), beta, worstYear };
}

// ── so với hồ sơ ─────────────────────────────────────────────

const pct = (x: number, d = 1): string => (x * 100).toFixed(d).replace(".", ",") + "%";
const num = (x: number, d = 2): string => x.toFixed(d).replace(".", ",");
const ty = (v: number): string => (v / 1e9).toFixed(1).replace(".", ",") + " tỷ đồng";

export interface ScreenInput {
  profile: FitProfile;
  universe: UniverseRow[];
  prices: Map<string, StockBar[]>;
  /** Chỉ số VN30: ngày → giá đóng cửa */
  index: Map<string, number>;
  /** Phần cổ phiếu người dùng đang có: mã → giá trị VND */
  holdings?: Map<string, number>;
}

export function screenStocks(input: ScreenInput): ScreenResult {
  const { profile, universe, prices, index } = input;
  const band = INVESTOR_PROFILE_BANDS.find((b) => b.id === profile.bandId);
  const drawdownLimit = DRAWDOWN_LIMITS[profile.bandId];
  const betaLimit = BETA_LIMITS[profile.bandId];
  const liquidityMinVnd = profile.needsLiquidity ? LIQUIDITY_MIN_VND_NEEDS_CASH : LIQUIDITY_MIN_VND;
  const excluded = profile.constraints.some((c) => c.toLowerCase().includes("cổ phiếu đơn lẻ"));

  // tỷ trọng ngành trong phần cổ phiếu đang có (chỉ mã thuộc vũ trụ)
  const sectorOf = new Map(universe.map((u) => [u.symbol, u.sector]));
  const holdings = input.holdings ?? new Map<string, number>();
  const bySector = new Map<string, number>();
  let held = 0;
  for (const [sym, v] of holdings) {
    const s = sectorOf.get(sym);
    if (!s || !(v > 0)) continue;
    bySector.set(s, (bySector.get(s) ?? 0) + v);
    held += v;
  }
  const mySectorShares = [...bySector.entries()]
    .map(([sector, v]) => ({ sector, share: held > 0 ? v / held : 0 }))
    .sort((a, b) => a.sector.localeCompare(b.sector, "vi"));
  const shareOf = new Map(mySectorShares.map((s) => [s.sector, s.share]));

  const counts: Record<ScreenLabel, number> = { trong_nguong: 0, vuot_nguong: 0, chua_du_du_lieu: 0, loai_theo_rang_buoc: 0 };
  const items: ScreenItem[] = [...universe]
    .sort((a, b) => a.symbol.localeCompare(b.symbol))
    .map((u) => {
      const m = measureStock(prices.get(u.symbol) ?? [], index);
      const notes: string[] = [];
      const share = shareOf.get(u.sector);
      if (share !== undefined && share >= SECTOR_OVERLAP_SHARE) {
        notes.push(`Ngành ${u.sector} đã chiếm ${pct(share, 0)} phần cổ phiếu bạn đang có (lưu ý mức tập trung, không đổi nhãn).`);
      }
      const checks: ScreenCheck[] = [];
      let label: ScreenLabel;
      if (excluded) {
        label = "loai_theo_rang_buoc";
        notes.push('Bạn đã chọn "không muốn cổ phiếu đơn lẻ" trong hồ sơ — số đo chỉ để tham khảo.');
      } else if (m.volAnn === null || m.maxDrawdown === null) {
        label = "chua_du_du_lieu";
        notes.push(`Mới có ${m.sessions} phiên giá (cần ≥ ${SCREEN_MIN_SESSIONS} phiên ≈ 1 năm) — chưa đánh giá.`);
      } else {
        checks.push({
          id: "sut_giam",
          pass: m.maxDrawdown <= drawdownLimit,
          text: `Sụt giảm sâu nhất ${m.from?.slice(0, 4)}–${m.to?.slice(0, 4)}: −${pct(m.maxDrawdown)} ${m.maxDrawdown <= drawdownLimit ? "≤" : ">"} ngưỡng ${pct(drawdownLimit, 0)} của bậc ${band?.label ?? profile.bandId}`,
        });
        if (profile.volTolerance !== null) {
          checks.push({
            id: "bien_dong",
            pass: m.volAnn <= profile.volTolerance,
            text: `Biến động năm ${pct(m.volAnn)} ${m.volAnn <= profile.volTolerance ? "≤" : ">"} mức ${pct(profile.volTolerance, 0)} bạn chọn`,
          });
        }
        if (m.beta !== null) {
          checks.push({
            id: "beta",
            pass: m.beta <= betaLimit,
            text: `Beta so với VN30 ${num(m.beta)} ${m.beta <= betaLimit ? "≤" : ">"} mức ${num(betaLimit, 1)} của bậc ${band?.label ?? profile.bandId}`,
          });
        }
        if (m.liquidityVnd !== null) {
          checks.push({
            id: "thanh_khoan",
            pass: m.liquidityVnd >= liquidityMinVnd,
            text: `Giá trị khớp lệnh trung vị ${LIQUIDITY_WINDOW} phiên ${ty(m.liquidityVnd)} ${m.liquidityVnd >= liquidityMinVnd ? "≥" : "<"} mức ${ty(liquidityMinVnd)}${profile.needsLiquidity ? " (bạn cần rút tiền thường xuyên)" : ""}`,
          });
        }
        if (profile.horizonUnderOneYear && m.worstYear !== null) {
          checks.push({
            id: "thoi_han",
            pass: m.worstYear >= SHORT_HORIZON_WORST_YEAR,
            text: `Thời hạn dưới 1 năm: 12 tháng tệ nhất ${m.worstYear < 0 ? "−" : "+"}${pct(Math.abs(m.worstYear))} ${m.worstYear >= SHORT_HORIZON_WORST_YEAR ? "≥" : "<"} mức −${pct(-SHORT_HORIZON_WORST_YEAR, 0)}`,
          });
        }
        label = checks.every((c) => c.pass) ? "trong_nguong" : "vuot_nguong";
      }
      counts[label] += 1;
      return {
        symbol: u.symbol,
        sector: u.sector,
        exchange: u.exchange,
        label,
        labelText: SCREEN_LABEL_TEXT[label],
        checks,
        notes,
        measure: m,
        inMyPortfolio: (holdings.get(u.symbol) ?? 0) > 0,
      };
    });

  let summaryNote: string | null = null;
  if (excluded) {
    summaryNote = 'Hồ sơ của bạn chọn "không muốn cổ phiếu đơn lẻ" — bảng dưới chỉ để tham khảo đặc tính.';
  } else if (counts.trong_nguong === 0 && counts.vuot_nguong > 0) {
    summaryNote = `Không mã nào nằm trong mọi ngưỡng của bậc ${band?.label ?? profile.bandId}: cổ phiếu đơn lẻ thường dao động mạnh hơn mức hồ sơ này chấp nhận. Có thể xem các LOẠI kênh khác tại #/channels.`;
  }
  return {
    bandId: profile.bandId,
    bandLabel: band?.label ?? profile.bandId,
    thresholds: { drawdownLimit, volLimit: profile.volTolerance, betaLimit, liquidityMinVnd, shortHorizon: profile.horizonUnderOneYear },
    items,
    counts,
    mySectorShares,
    summaryNote,
    guide: BAND_SCREEN_GUIDE[profile.bandId],
    defaultView: excluded || SCREEN_COLLAPSED_BANDS.has(profile.bandId) || counts.trong_nguong === 0 ? "collapsed" : "table",
    disclaimer: STOCK_SCREEN_DISCLAIMER,
  };
}

// ── đọc CSV (chuỗi) ──────────────────────────────────────────

function rowsOf(csv: string): { header: string[]; rows: string[][] } {
  const lines = csv.trim().split(/\r?\n/);
  const header = (lines[0] ?? "").split(",").map((h) => h.trim());
  return { header, rows: lines.slice(1).filter(Boolean).map((l) => l.split(",")) };
}

export function parseUniverseCsv(csv: string): { universe: UniverseRow[]; fetchedAt: string | null; listSource: string | null } {
  const { header, rows } = rowsOf(csv);
  const i = (n: string) => header.indexOf(n);
  const universe = rows
    .filter((r) => r[i("symbol")])
    .map((r) => ({ symbol: r[i("symbol")]!.trim().toUpperCase(), exchange: (r[i("exchange")] ?? "").trim(), sector: (r[i("sector")] ?? "Khác").trim() || "Khác" }));
  return { universe, fetchedAt: rows[0]?.[i("fetched_at")]?.trim() ?? null, listSource: rows[0]?.[i("list_source")]?.trim() ?? null };
}

export function parseStocksCsv(csv: string): Map<string, StockBar[]> {
  const { header, rows } = rowsOf(csv);
  const [iD, iT, iA, iV, iC] = ["date", "ticker", "adj_close", "value", "close"].map((n) => header.indexOf(n));
  const out = new Map<string, StockBar[]>();
  for (const r of rows) {
    const t = r[iT!]?.trim().toUpperCase();
    const a = Number(r[iA!]);
    if (!t || !(a > 0)) continue;
    const list = out.get(t) ?? [];
    const c = iC! >= 0 ? Number(r[iC!]) : NaN;
    list.push({ date: r[iD!]!.trim(), adjClose: a, value: Number(r[iV!]) || 0, ...(c > 0 ? { close: c } : {}) });
    out.set(t, list);
  }
  return out;
}

export function parseIndexCsv(csv: string): Map<string, number> {
  const { header, rows } = rowsOf(csv);
  const iD = header.indexOf("date");
  const iC = header.indexOf("close");
  const out = new Map<string, number>();
  for (const r of rows) {
    const c = Number(r[iC]);
    if (r[iD] && c > 0) out.set(r[iD]!.trim(), c);
  }
  return out;
}
