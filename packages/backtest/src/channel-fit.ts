/**
 * K1a — "Kênh nào hợp với TÔI": 6 LOẠI kênh đầu tư × hồ sơ J1 × (ngữ cảnh) GRI. Engine PURE.
 *
 * Trả lời "loại kênh nào hợp với tôi", KHÔNG trả lời "mua gì": không tên sản phẩm/mã/quỹ/ngân hàng,
 * không xếp hạng "tốt nhất" (thứ tự hiển thị CỐ ĐỊNH theo CHANNELS), không điểm tổng hợp.
 * Mỗi nhãn kèm reasons[] có số cụ thể; GRI chỉ thêm dòng ngữ cảnh (context[]), KHÔNG đổi nhãn.
 */

import type { PriceSeries } from "@smart-invest/shared";
import { runBacktest } from "./engine.js";
import {
  J2_BACKTEST_PERIOD,
  J2_PAST_LABEL,
  classesExcludedByConstraints,
  seriesInVnd,
} from "./allocation-templates.js";
import type { InvestorBandId, InvestorProfileResult } from "./investor-profile.js";
import { INVESTOR_PROFILE_BANDS } from "./investor-profile.js";
import { SAVINGS_RATES, SAVINGS_RATES_UPDATED_AT } from "./savings-rates.js";

export type ChannelId =
  | "tien_gui"
  | "quy_trai_phieu"
  | "quy_co_phieu"
  | "co_phieu_le"
  | "vang"
  | "crypto";

export type ChannelFitLabel = "khop" | "can_nhac" | "lech" | "loai_theo_rang_buoc";

/** Nhãn hiển thị — trung tính, KHÔNG xếp hạng */
export const FIT_LABEL_TEXT: Record<ChannelFitLabel, string> = {
  khop: "Khớp hồ sơ của bạn",
  can_nhac: "Cân nhắc",
  lech: "Lệch hồ sơ của bạn",
  loai_theo_rang_buoc: "Loại theo lựa chọn của bạn",
};

export const CHANNEL_FIT_DISCLAIMER =
  "Thông tin tham khảo về đặc tính từng LOẠI kênh, không phải tư vấn đầu tư; quá khứ không đảm bảo tương lai.";

/** Ngưỡng sụt giảm tối đa (tỷ lệ) theo bậc hồ sơ J1 — hằng export, test biên */
export const DRAWDOWN_LIMITS: Record<InvestorBandId, number> = {
  bao_thu: 0.05,
  than_trong: 0.1,
  can_bang: 0.2,
  tang_truong: 0.35,
  chu_dong: 0.5,
};

/** Biên "cân nhắc": ≤ 1,5× ngưỡng */
export const CAN_NHAC_MULTIPLIER = 1.5;
/** Năm tệ nhất dưới mức này + thời hạn < 1 năm → hạ một bậc */
export const SHORT_HORIZON_WORST_YEAR = -0.1;
/** GRI chỉ thêm ngữ cảnh cho kênh có biến động năm trên mức này */
export const GRI_CONTEXT_VOL = 0.15;

const EPS = 1e-9;

export interface ChannelStatic {
  id: ChannelId;
  label: string;
  /** Kênh khóa kỳ hạn (rút sớm mất quyền lợi) — dùng cho luật thanh khoản */
  lockedTerm: boolean;
  /** Thanh khoản — bảng tĩnh có nguồn */
  liquidity: string;
  /** Dải phí điển hình — bảng tĩnh có nguồn */
  typicalCost: string;
  /** Nguồn + ngày của 2 cột tĩnh trên */
  staticSource: string;
  /** Mô tả nguồn đo (không tên mã/sản phẩm) */
  measureSource: string;
  /** Ghi chú trung thực về giới hạn dữ liệu */
  notes: string[];
}

export const CHANNELS_STATIC_UPDATED_AT = "2026-12-03";
const STATIC_SOURCE =
  "Bảng tĩnh tổng hợp thủ công từ điều khoản/biểu phí công khai điển hình (cập nhật " +
  CHANNELS_STATIC_UPDATED_AT +
  ") — dải tham khảo, cần rà lại định kỳ.";

/** 6 loại kênh — THỨ TỰ CỐ ĐỊNH (không sắp theo độ khớp, tránh thành xếp hạng) */
export const CHANNELS: ChannelStatic[] = [
  {
    id: "tien_gui",
    label: "Tiền gửi có kỳ hạn",
    lockedTerm: true,
    liquidity: "Rút trước hạn thường chỉ hưởng lãi không kỳ hạn (mất phần lãi kỳ hạn)",
    typicalCost: "Không phí giữ; chi phí là phần lãi mất khi rút sớm",
    staticSource: STATIC_SOURCE,
    measureSource: "Bảng lãi suất tiết kiệm tham chiếu (trung bình kỳ hạn 12 tháng), cập nhật " + SAVINGS_RATES_UPDATED_AT,
    notes: ["Lãi suất là mức tham chiếu tại một thời điểm, không phải chuỗi lịch sử; biến động và sụt giảm giá trị gốc coi như 0."],
  },
  {
    id: "quy_trai_phieu",
    label: "Quỹ trái phiếu",
    lockedTerm: false,
    liquidity: "Thường T+1 đến T+3 theo kỳ giao dịch của quỹ",
    typicalCost: "Phí quản lý khoảng 0,5–1,5%/năm, có thể thêm phí giao dịch/rút",
    staticSource: STATIC_SOURCE,
    measureSource: "Chưa có chuỗi dữ liệu trong bộ dữ liệu hiện tại",
    notes: ["Chưa đo: bộ dữ liệu chưa có chuỗi giá trị quỹ trái phiếu trong nước; đặc tính là giả định có nhãn, không phải số đo."],
  },
  {
    id: "quy_co_phieu",
    label: "Quỹ cổ phiếu / ETF",
    lockedTerm: false,
    liquidity: "Quỹ niêm yết: khớp trong phiên (T+2); quỹ chứng chỉ không niêm yết: thường T+2 đến T+4",
    typicalCost: "Phí quản lý khoảng 0,5–2,0%/năm, cộng phí giao dịch/rút",
    staticSource: STATIC_SOURCE,
    measureSource: "Chỉ số VN30 (quỹ bám chỉ số) — chưa trừ phí quản lý và sai lệch bám chỉ số",
    notes: ["Đo trên chỉ số mà quỹ bám theo, không phải giá trị quỹ thật: chưa trừ phí quản lý và sai lệch bám chỉ số; quỹ chủ động có thể khác."],
  },
  {
    id: "co_phieu_le",
    label: "Cổ phiếu riêng lẻ",
    lockedTerm: false,
    liquidity: "Khớp trong phiên, về tài khoản T+2",
    typicalCost: "Phí giao dịch khoảng 0,15–0,35% mỗi lượt, thuế thu nhập chuyển nhượng 0,1% giá trị giao dịch",
    staticSource: STATIC_SOURCE,
    measureSource: "Chỉ số rổ cổ phiếu vốn hoá lớn làm CẬN DƯỚI (không có chuỗi từng mã trong dữ liệu)",
    notes: ["Rủi ro riêng lẻ thường CAO HƠN chỉ số — số đo ở đây là cận dưới của biến động và sụt giảm."],
  },
  {
    id: "vang",
    label: "Vàng",
    lockedTerm: false,
    liquidity: "Ngay trong giờ giao dịch của cửa hàng; chênh lệch giá hai chiều đáng kể",
    typicalCost: "Chênh lệch giá hai chiều khoảng 1–3% (tuỳ loại và thời điểm), phí gia công với vàng nhẫn/trang sức",
    staticSource: STATIC_SOURCE,
    measureSource: "Giá vàng thế giới quy VND qua tỷ giá USD/VND",
    notes: ["Chưa gồm chênh lệch giá vàng trong nước so với giá thế giới (không có trong dữ liệu)."],
  },
  {
    id: "crypto",
    label: "Tiền mã hoá",
    lockedTerm: false,
    liquidity: "Giao dịch 24/7 trên sàn; rủi ro thanh khoản khi thị trường biến động mạnh",
    typicalCost: "Phí sàn khoảng 0,1–0,5% mỗi lệnh, cộng phí rút/chuyển",
    staticSource: STATIC_SOURCE,
    measureSource: "Một đồng đại diện cho cả lớp (không phải đề xuất đồng cụ thể) quy VND qua tỷ giá USD/VND",
    notes: ["Chuỗi đại diện lớp tài sản; từng đồng riêng lẻ thường biến động và sụt giảm mạnh hơn."],
  },
];

/** Tệp dữ liệu K1 cần — truyền tường minh cho loadCsvDir (tránh đụng tệp trùng ticker) */
export const K1_PRICE_FILES = [
  "btc_usd.csv",
  "gold_gc.csv",
  "usdvnd.csv",
  "vn30.csv",
];

export interface ChannelMeasure extends ChannelStatic {
  /** Độ biến động năm (tỷ lệ); null khi chưa đo */
  volAnn: number | null;
  /** Sụt giảm sâu nhất (tỷ lệ dương, 0.38 = −38%); null khi chưa đo */
  maxDrawdown: number | null;
  /** Năm lịch tệ nhất (chỉ năm có đủ dữ liệu) */
  worstYear: { year: number; ret: number } | null;
  cagr: number | null;
  measured: boolean;
  /** Kỳ đo thực tế (đã cắt theo dữ liệu có) */
  period: { startDate: string; endDate: string } | null;
  /** Nhãn "quá khứ không cam kết" */
  pastLabel: string;
}

interface Equity {
  date: string;
  value: number;
}

function worstCalendarYear(curve: Equity[]): { year: number; ret: number } | null {
  const byYear = new Map<number, Equity[]>();
  for (const p of curve) {
    const y = Number(p.date.slice(0, 4));
    const arr = byYear.get(y) ?? [];
    arr.push(p);
    byYear.set(y, arr);
  }
  let worst: { year: number; ret: number } | null = null;
  const years = [...byYear.keys()].sort((a, b) => a - b);
  for (const y of years) {
    const pts = byYear.get(y)!;
    // năm "đủ": phủ từ đầu tới cuối năm (bỏ năm cắt nửa chừng)
    const first = pts[0]!.date;
    const last = pts[pts.length - 1]!.date;
    if (first > `${y}-01-15` || last < `${y}-12-15`) continue;
    // lợi suất năm = cuối năm / cuối năm trước (hoặc đầu năm nếu năm đầu)
    const prev = byYear.get(y - 1);
    const base = prev ? prev[prev.length - 1]!.value : pts[0]!.value;
    const ret = pts[pts.length - 1]!.value / base - 1;
    if (!worst || ret < worst.ret) worst = { year: y, ret };
  }
  return worst;
}

function measureSeries(
  series: PriceSeries | undefined,
): Pick<ChannelMeasure, "volAnn" | "maxDrawdown" | "worstYear" | "cagr" | "measured" | "period"> {
  const none = { volAnn: null, maxDrawdown: null, worstYear: null, cagr: null, measured: false, period: null };
  if (!series || series.rows.length < 30) return none;
  const dates = series.rows.map((r) => r.date).filter((d) => d >= J2_BACKTEST_PERIOD.startDate && d <= J2_BACKTEST_PERIOD.endDate).sort();
  if (dates.length < 30) return none;
  const period = { startDate: dates[0]!, endDate: dates[dates.length - 1]! };
  const map = new Map<string, PriceSeries>([[series.ticker, series]]);
  const report = runBacktest(
    {
      assetMap: { x: series.ticker },
      allocations: [{ assetClass: "x", weight: 1 }],
      rebalance: { frequency: "none" },
      fees: { rate: 0 },
      period,
      initialCapital: 1_000_000_000,
    },
    map,
  );
  return {
    volAnn: report.volatility,
    maxDrawdown: report.maxDrawdown,
    worstYear: worstCalendarYear(report.equityCurve),
    cagr: report.cagr,
    measured: true,
    period,
  };
}

function tienGuiMeasure(): ReturnType<typeof measureSeries> {
  const avg12m = SAVINGS_RATES.reduce((s, r) => s + r.term12m, 0) / SAVINGS_RATES.length / 100;
  return {
    volAnn: 0,
    maxDrawdown: 0,
    // Lãi suất tham chiếu một thời điểm, không phải chuỗi lịch sử → không có "năm lịch tệ nhất"
    worstYear: null,
    cagr: avg12m,
    measured: true,
    period: { startDate: SAVINGS_RATES_UPDATED_AT, endDate: SAVINGS_RATES_UPDATED_AT },
  };
}

function pick(priceData: Map<string, PriceSeries>, ticker: string): PriceSeries | undefined {
  return priceData.get(ticker);
}

/**
 * measureChannels — đo 6 loại kênh trên priceData (PURE; KHÔNG fetch).
 * Cần các ticker: BTC, GC=F, USDVND, VN30 (xem K1_PRICE_FILES). Thiếu chuỗi → kênh đó measured=false.
 */
export function measureChannels(priceData: Map<string, PriceSeries>): ChannelMeasure[] {
  const usd = pick(priceData, "USDVND");
  const toVnd = (s: PriceSeries | undefined): PriceSeries | undefined =>
    s && usd ? seriesInVnd(s, usd) : undefined;
  const by: Record<ChannelId, ReturnType<typeof measureSeries>> = {
    tien_gui: tienGuiMeasure(),
    quy_trai_phieu: measureSeries(undefined),
    quy_co_phieu: measureSeries(pick(priceData, "VN30")),
    co_phieu_le: measureSeries(pick(priceData, "VN30")),
    vang: measureSeries(toVnd(pick(priceData, "GC=F"))),
    crypto: measureSeries(toVnd(pick(priceData, "BTC"))),
  };
  return CHANNELS.map((c) => ({ ...c, ...by[c.id], pastLabel: J2_PAST_LABEL }));
}

// ── Khớp hồ sơ ───────────────────────────────────────────────

export interface FitProfile {
  bandId: InvestorBandId;
  /** Mức BIẾN ĐỘNG/NĂM người dùng chấp nhận (tỷ lệ) nếu trả lời có số; null → bỏ kiểm biến động */
  volTolerance: number | null;
  /** Thời hạn giữ dưới 1 năm */
  horizonUnderOneYear: boolean;
  /** Có thể cần rút tiền sớm/thường xuyên */
  needsLiquidity: boolean;
  /** Ràng buộc J1 ("không crypto"…) */
  constraints: string[];
}

/** option câu bien_do_nam (biến động/năm chấp nhận) → tỷ lệ; "trên 30%" không có số cụ thể → null */
const TOLERANCE_BY_OPTION: Record<string, number | null> = {
  "5_phan_tram": 0.05,
  "10_phan_tram": 0.1,
  "20_phan_tram": 0.2,
  "30_phan_tram": 0.3,
  tren_30: null,
};

/** Trích FitProfile từ kết quả scoreProfile (J1) — đọc đúng câu trả lời, không suy diễn */
export function fitProfileFromJ1(result: InvestorProfileResult): FitProfile {
  const a = result.answers;
  const tolOpt = a["bien_do_nam"];
  return {
    bandId: result.band.id,
    volTolerance: tolOpt !== undefined ? (TOLERANCE_BY_OPTION[tolOpt] ?? null) : null,
    horizonUnderOneYear: a["thoi_han"] === "duoi_1_nam",
    needsLiquidity: a["thanh_khoan"] === "thuong_xuyen" || a["thanh_khoan"] === "nhieu_lan",
    constraints: [...result.constraints],
  };
}

export interface ChannelFit {
  id: ChannelId;
  label: string;
  fit: ChannelFitLabel;
  fitLabel: string;
  /** Mỗi luật áp dụng = 1 dòng, có số cụ thể */
  reasons: string[];
  /** Ngữ cảnh GRI — KHÔNG ảnh hưởng nhãn */
  context: string[];
  measure: ChannelMeasure;
}

export interface ChannelFitResult {
  bandId: InvestorBandId;
  bandLabel: string;
  /** Ngưỡng sụt giảm sâu nhất theo bậc */
  drawdownLimit: number;
  /** Mức biến động/năm người dùng chọn (null = không kiểm) */
  volLimit: number | null;
  items: ChannelFit[];
  disclaimer: string;
  pastLabel: string;
}

const ORDER: ChannelFitLabel[] = ["lech", "can_nhac", "khop"];
function down(l: ChannelFitLabel): ChannelFitLabel {
  const i = ORDER.indexOf(l);
  return ORDER[Math.max(0, i - 1)]!;
}
function shiftDays(d: string, n: number): string {
  const t = new Date(d + "T00:00:00Z");
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}
/** Số sụt giảm hiển thị: 1 chữ số thập phân, 0 → "0%" (không "−0%") */
const neg = (dd: number): string => (dd === 0 ? "0%" : "−" + pct(dd, 1));
const pct = (x: number, d = 0): string => (x * 100).toFixed(d).replace(".", ",") + "%";

function excludedChannels(constraints: string[]): Set<ChannelId> {
  const out = new Set<ChannelId>();
  for (const ac of classesExcludedByConstraints(constraints)) if (ac === "crypto") out.add("crypto");
  for (const c of constraints) if (c.toLowerCase().includes("cổ phiếu đơn lẻ")) out.add("co_phieu_le");
  return out;
}

export interface FitInput {
  profile: FitProfile;
  channels: ChannelMeasure[];
  /** Nhãn band GRI hiện tại (id) — chỉ để thêm ngữ cảnh */
  griBand?: { id: string; label: string } | null;
  /** Cờ chung của hồ sơ J5a: tắt → không thêm ngữ cảnh GRI */
  griTiltEnabled?: boolean;
}

const GRI_CONTEXT_BANDS = new Set(["nguy_co_cao", "khung_hoang"]);

export function fitChannels(input: FitInput): ChannelFitResult {
  const { profile, channels } = input;
  const band = INVESTOR_PROFILE_BANDS.find((b) => b.id === profile.bandId);
  if (!band) throw new Error(`Bậc không tồn tại: ${profile.bandId}`);
  const limit = DRAWDOWN_LIMITS[profile.bandId];
  const limitSrc = `bậc ${band.label}`;
  const volLimit = profile.volTolerance ?? null;
  const excluded = excludedChannels(profile.constraints);

  const items: ChannelFit[] = channels.map((m) => {
    const reasons: string[] = [];
    const context: string[] = [];
    const snapshot = !!m.period && m.period.startDate === m.period.endDate;
    const per = !m.period
      ? ""
      : snapshot
        ? "theo bảng lãi suất tham chiếu"
        : `${m.period.startDate.slice(0, 4)}–${m.period.endDate.slice(0, 4)}`;

    if (excluded.has(m.id)) {
      reasons.push(`Bạn đã chọn không sở hữu loại này (ràng buộc cá nhân) — không đánh giá mức khớp.`);
      return finish(m, "loai_theo_rang_buoc", reasons, context, input);
    }

    let fit: ChannelFitLabel;
    if (!m.measured || m.maxDrawdown === null) {
      fit = "can_nhac";
      reasons.push("Chưa đo được: bộ dữ liệu chưa có chuỗi cho loại này; đặc tính là giả định có nhãn, do đó nhãn tối đa là Cân nhắc.");
    } else {
      const dd = m.maxDrawdown;
      let ddFit: ChannelFitLabel;
      if (dd <= limit + EPS) {
        ddFit = "khop";
        reasons.push(`Sụt giảm sâu nhất ${per}: ${neg(dd)} ≤ ngưỡng ${pct(limit)} của ${limitSrc}.`);
      } else if (dd <= limit * CAN_NHAC_MULTIPLIER + EPS) {
        ddFit = "can_nhac";
        reasons.push(
          `Sụt giảm sâu nhất ${per}: ${neg(dd)} vượt ngưỡng ${pct(limit)} của ${limitSrc} nhưng trong 1,5× ngưỡng (${pct(limit * CAN_NHAC_MULTIPLIER, 1)}).`,
        );
      } else {
        ddFit = "lech";
        reasons.push(
          `Sụt giảm sâu nhất ${per}: ${neg(dd)} > 1,5× ngưỡng (${pct(limit * CAN_NHAC_MULTIPLIER, 1)}; ngưỡng ${pct(limit)} của ${limitSrc}).`,
        );
      }
      fit = ddFit;
      if (volLimit !== null && m.volAnn !== null) {
        const v = m.volAnn;
        let vFit: ChannelFitLabel;
        if (v <= volLimit + EPS) {
          vFit = "khop";
          reasons.push(`Biến động năm ${pct(v, 1)} ≤ mức ${pct(volLimit)} bạn chọn.`);
        } else if (v <= volLimit * CAN_NHAC_MULTIPLIER + EPS) {
          vFit = "can_nhac";
          reasons.push(`Biến động năm ${pct(v, 1)} vượt mức ${pct(volLimit)} bạn chọn nhưng trong 1,5× (${pct(volLimit * CAN_NHAC_MULTIPLIER, 1)}).`);
        } else {
          vFit = "lech";
          reasons.push(`Biến động năm ${pct(v, 1)} > 1,5× mức ${pct(volLimit)} bạn chọn (${pct(volLimit * CAN_NHAC_MULTIPLIER, 1)}).`);
        }
        // nhãn cuối = nhãn XẤU HƠN của hai kiểm
        if (ORDER.indexOf(vFit) < ORDER.indexOf(fit)) fit = vFit;
      }
    }

    if (m.period && !snapshot && m.period.startDate > shiftDays(J2_BACKTEST_PERIOD.startDate, 30)) {
      reasons.push(
        `Kỳ đo của loại này (${per}) ngắn hơn kỳ chuẩn (${J2_BACKTEST_PERIOD.startDate.slice(0, 4)}–${J2_BACKTEST_PERIOD.endDate.slice(0, 4)}): số sụt giảm có thể chưa phản ánh giai đoạn xấu hơn.`,
      );
    }

    if (m.id === "co_phieu_le") {
      reasons.push("Số đo dùng chỉ số rổ cổ phiếu vốn hoá lớn làm cận dưới; rủi ro riêng lẻ thường cao hơn chỉ số.");
    }

    if (profile.horizonUnderOneYear && m.worstYear && m.worstYear.ret < SHORT_HORIZON_WORST_YEAR) {
      const before = fit;
      fit = down(fit);
      reasons.push(
        before === fit
          ? `Thời hạn dưới 1 năm và năm tệ nhất ${m.worstYear.year} là −${pct(-m.worstYear.ret)} (< −10%) — đã ở mức thấp nhất, không hạ thêm.`
          : `Thời hạn dưới 1 năm và năm tệ nhất ${m.worstYear.year} là −${pct(-m.worstYear.ret)} (< −10%) — hạ một bậc.`,
      );
    }

    if (profile.needsLiquidity && m.lockedTerm) {
      const before = fit;
      fit = down(fit);
      reasons.push(
        before === fit
          ? "Bạn có thể cần rút tiền sớm, loại này khóa kỳ hạn — đã ở mức thấp nhất, không hạ thêm."
          : "Bạn có thể cần rút tiền sớm, loại này khóa kỳ hạn (rút trước hạn mất lãi) — hạ một bậc.",
      );
    }
    return finish(m, fit, reasons, context, input);
  });

  return {
    bandId: profile.bandId,
    bandLabel: band.label,
    drawdownLimit: limit,
    volLimit,
    items,
    disclaimer: CHANNEL_FIT_DISCLAIMER,
    pastLabel: J2_PAST_LABEL,
  };
}

function finish(
  m: ChannelMeasure,
  fit: ChannelFitLabel,
  reasons: string[],
  context: string[],
  input: FitInput,
): ChannelFit {
  const gri = input.griBand;
  if (
    input.griTiltEnabled !== false &&
    gri &&
    GRI_CONTEXT_BANDS.has(gri.id) &&
    m.volAnn !== null &&
    m.volAnn > GRI_CONTEXT_VOL
  ) {
    context.push(
      `GRI hiện ở ${gri.label}: biến động ngắn hạn thường lớn hơn bình thường (loại này có biến động năm ${pct(m.volAnn)}); chỉ là ngữ cảnh, không đổi nhãn.`,
    );
  }
  return { id: m.id, label: m.label, fit, fitLabel: FIT_LABEL_TEXT[fit], reasons, context, measure: m };
}
