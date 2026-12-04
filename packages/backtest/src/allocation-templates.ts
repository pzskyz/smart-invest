/**
 * B3-N49 — Bộ J J2: 5 template phân bổ ĐÃ BACKTEST theo LOẠI tài sản
 * cho 5 bậc hồ sơ J1 (B3-N48).
 *
 * ALLOCATION_TEMPLATES: 5 hằng (Bảo thủ→Chủ động) — dải % theo LOẠI tài sản
 * (tiền gửi · vàng · cổ phiếu VN · cổ phiếu Mỹ · crypto), dải tổng = 100.
 *
 * runTemplateBacktests: backtest THẬT 2020–2025 trên dataset hiện có
 * (KHÔNG fetch mới): VNINDEX (cổ phiếu VN), GSPC (cổ phiếu Mỹ), GC=F ×
 * USDVND (vàng quy VND), BTC (crypto), tiền gửi = lãi cố định giả định
 * (TIEN_GUI_LAI_CO_DINH, ghi rõ trong giả định) — qua runBacktest engine.
 *
 * Result: metrics (CAGR/vol/maxDD/sharpe/recoveryDays) cho từng template +
 * từng lớp; GIẢ ĐỊNH + GIỚI HẠN + nhãn "kết quả quá khứ — không cam kết";
 * constraints J1 (từ scoreProfile) → lớp tương ứng bị loại (0%) + ghi nhận.
 *
 * Deny-list: KHÔNG nêu tên mã/quỹ/ETF/bảo hiểm cụ thể — chỉ LOẠI tài sản.
 * KHÔNG Postgres/UI/API (J3/J4/J5 kế tiếp).
 */

import type { InvestorBandId } from "./investor-profile.js";
import { runBacktest } from "./engine.js";
import type { PriceSeries, BacktestReport } from "@smart-invest/shared";

export type J2AssetClass = "tien_gui" | "vang" | "co_phieu_vn" | "co_phieu_my" | "crypto";

export interface AllocationRange {
  assetClass: J2AssetClass;
  /** Nhãn LOẠI tài sản (không tên sản phẩm) */
  label: string;
  /** % tối thiểu trong dải */
  min: number;
  /** % tối đa trong dải */
  max: number;
}

export interface J2Template {
  bandId: InvestorBandId;
  bandLabel: string;
  /** Tên template theo mục tiêu (không tên sản phẩm) */
  name: string;
  ranges: AllocationRange[];
}

/** 5 template — dải % theo lớp; sum biên phủ 100 (test khẳng định) */
export const ALLOCATION_TEMPLATES: J2Template[] = [
  {
    bandId: "bao_thu",
    bandLabel: "Bảo thủ",
    name: "Giữ giá trị",
    ranges: [
      // 04/12: thu hẹp (trước 70–90/8–20/0–8/0–8/0–2) vì góc rủi ro cao của dải có maxDD 6,4% > ngưỡng 5%
      // (docs/research-chi-bao-va-danh-muc-theo-khau-vi-2026-12-03.md); nay góc xấu nhất 4,7% — test chặn hồi quy
      { assetClass: "tien_gui", label: "tiền gửi", min: 75, max: 90 },
      { assetClass: "vang", label: "vàng", min: 8, max: 15 },
      { assetClass: "co_phieu_vn", label: "cổ phiếu VN", min: 0, max: 6 },
      { assetClass: "co_phieu_my", label: "cổ phiếu Mỹ", min: 0, max: 6 },
      { assetClass: "crypto", label: "crypto", min: 0, max: 1 },
    ],
  },
  {
    bandId: "than_trong",
    bandLabel: "Thận trọng",
    name: "Vượt lạm phát",
    ranges: [
      { assetClass: "tien_gui", label: "tiền gửi", min: 55, max: 70 },
      { assetClass: "vang", label: "vàng", min: 15, max: 25 },
      { assetClass: "co_phieu_vn", label: "cổ phiếu VN", min: 5, max: 15 },
      { assetClass: "co_phieu_my", label: "cổ phiếu Mỹ", min: 5, max: 11 },
      // 04/12: trần crypto 5→3 và cổ phiếu Mỹ 12→11 (góc rủi ro cao của dải 10,4% > ngưỡng 10% → 9,8%)
      { assetClass: "crypto", label: "crypto", min: 0, max: 3 },
    ],
  },
  {
    bandId: "can_bang",
    bandLabel: "Cân bằng",
    name: "Sinh lời ổn định",
    ranges: [
      { assetClass: "tien_gui", label: "tiền gửi", min: 40, max: 55 },
      { assetClass: "vang", label: "vàng", min: 10, max: 20 },
      { assetClass: "co_phieu_vn", label: "cổ phiếu VN", min: 15, max: 30 },
      { assetClass: "co_phieu_my", label: "cổ phiếu Mỹ", min: 10, max: 20 },
      { assetClass: "crypto", label: "crypto", min: 0, max: 5 },
    ],
  },
  {
    bandId: "tang_truong",
    bandLabel: "Tăng trưởng",
    name: "Tăng trưởng 5–10 năm",
    ranges: [
      { assetClass: "tien_gui", label: "tiền gửi", min: 20, max: 35 },
      { assetClass: "vang", label: "vàng", min: 5, max: 15 },
      { assetClass: "co_phieu_vn", label: "cổ phiếu VN", min: 25, max: 40 },
      { assetClass: "co_phieu_my", label: "cổ phiếu Mỹ", min: 15, max: 30 },
      { assetClass: "crypto", label: "crypto", min: 0, max: 10 },
    ],
  },
  {
    bandId: "chu_dong",
    bandLabel: "Chủ động",
    name: "Tối đa hóa dài hạn",
    ranges: [
      { assetClass: "tien_gui", label: "tiền gửi", min: 5, max: 15 },
      { assetClass: "vang", label: "vàng", min: 5, max: 15 },
      { assetClass: "co_phieu_vn", label: "cổ phiếu VN", min: 30, max: 45 },
      { assetClass: "co_phieu_my", label: "cổ phiếu Mỹ", min: 25, max: 40 },
      { assetClass: "crypto", label: "crypto", min: 5, max: 15 },
    ],
  },
];

/** Giả định lãi tiền gửi cố định (%/năm) — GIẢ ĐỊNH ghi rõ, không sản phẩm */
export const TIEN_GUI_LAI_CO_DINH = 0.06;

/**
 * Cửa sổ backtest 2020–2025 (dataset hiện có — KHÔNG fetch mới).
 * startDate = 2020-01-02: ngày đầu MỌI series đều có giá (gold/sp500/VNINDEX
 * bắt đầu 02/01/2020 — engine bắt buộc giá tại ngày bắt đầu).
 */
export const J2_BACKTEST_PERIOD = { startDate: "2020-01-02", endDate: "2025-12-31" };

export const J2_PAST_LABEL =
  "Kết quả quá khứ — không cam kết kết quả tương lai.";

export const J2_DISCLAIMER =
  "Mô phỏng dựa trên dữ liệu lịch sử — tham khảo, KHÔNG phải tư vấn đầu tư.";

export const J2_GIA_DINH: string[] = [
  `Tiền gửi là lãi cố định giả định ${(TIEN_GUI_LAI_CO_DINH * 100).toFixed(0)}%/năm — KHÔNG phải sản phẩm/lãi suất thực của bất kỳ ngân hàng nào.`,
  "Vàng thế giới (GC=F) quy VND qua tỷ giá USD/VND — CHƯA tính chênh lệch giá vàng trong nước (SJC/nhẫn).",
  "CHƯA tính phí giao dịch/thuế/đòn bẩy; rebalance hằng năm về trọng số mục tiêu.",
  "Cổ phiếu VN dùng chỉ số tổng thị trường làm proxy; cổ phiếu Mỹ dùng S&P 500 làm proxy.",
];

export const J2_GIOI_HAN: string[] = [
  "Dải % là THAM KHẢO cấu trúc — cần cân đối với hoàn cảnh cá nhân (thanh khoản, ràng buộc).",
  "Dataset 2020–2025 chỉ phủ 1 chu kỳ thị trường — không đại diện cho mọi kịch bản.",
  "Crypto có biến động cực mạnh — dải nhỏ cũng tạo biên độ lớn cho tổng.",
  "Chỉ số proxy KHÔNG tái hiện đúng lợi nhuận đầu tư thực (trượt giá, cổ tức).",
];

/** Constraints J1 → lớp bị loại. "không cổ phiếu đơn lẻ" KHÔNG loại lớp nào
 * (template dùng chỉ số tổng proxy — ghi note trong result). */
export function classesExcludedByConstraints(constraints: string[]): J2AssetClass[] {
  const out: J2AssetClass[] = [];
  for (const c of constraints) {
    const lc = c.toLowerCase();
    if (lc.includes("crypto")) out.push("crypto");
  }
  return out;
}

/** Quy chuỗi giá USD sang VND: nhân close với tỷ giá USD/VND gần nhất (≤ ngày). K1 dùng lại cho vàng + crypto. */
export function seriesInVnd(series: PriceSeries, usdvnd?: PriceSeries): PriceSeries {
  return goldInVnd(series, usdvnd);
}

/** Giá vàng GC=F quy VND: nhân close với tỷ giá USD/VND gần nhất (≤ ngày) */
function goldInVnd(gold: PriceSeries, usdvnd?: PriceSeries): PriceSeries {
  if (!usdvnd) return gold;
  const rates = new Map<string, number>();
  for (const r of usdvnd.rows) rates.set(r.date, r.close);
  const dates = [...rates.keys()].sort();
  let last = dates[0] !== undefined ? rates.get(dates[0])! : undefined;
  const rows = gold.rows.map((r) => {
    const rt = rates.get(r.date);
    if (rt !== undefined) last = rt;
    const rate = last ?? 1;
    return {
      ...r,
      close: r.close * rate,
      open: r.open * rate,
      high: r.high * rate,
      low: r.low * rate,
    };
  });
  return { ticker: gold.ticker, rows };
}

/** Chuẩn bị data J2 (dùng lại cho J3 tilt): vàng quy VND + tiền gửi synthetic */
export function prepareJ2Data(priceData: Map<string, PriceSeries>): Map<string, PriceSeries> {
  const prepared = new Map(priceData);
  if (prepared.has("GC=F") && prepared.has("USDVND")) {
    prepared.set("GC=F", goldInVnd(prepared.get("GC=F")!, prepared.get("USDVND")));
  }
  const dateSet = new Set<string>();
  for (const s of prepared.values()) for (const r of s.rows) dateSet.add(r.date);
  const allDates = [...dateSet].sort();
  prepared.set("TIEN_GUI", depositSeries(allDates));
  return prepared;
}

/** Backtest 1 bộ trọng số % trên data J2 đã chuẩn bị (dùng lại cho J3 tilt) */
export function runJ2Weights(
  prepared: Map<string, PriceSeries>,
  weights: Array<{ assetClass: J2AssetClass; weight: number }>,
): BacktestReport {
  const assetMap: Record<string, string> = {
    tien_gui: "TIEN_GUI",
    vang: "GC=F",
    co_phieu_vn: "VNINDEX",
    co_phieu_my: "GSPC",
    crypto: "BTC",
  };
  return runBacktest(
    {
      assetMap,
      allocations: weights.map((w) => ({ assetClass: w.assetClass, weight: w.weight / 100 })),
      rebalance: { frequency: "annual" },
      fees: { rate: 0.0015 },
      period: J2_BACKTEST_PERIOD,
      initialCapital: 1_000_000_000,
    },
    prepared,
  );
}

/** Series tiền gửi synthetic: giá trị tăng theo lãi cố định theo ngày phiên VN */
function depositSeries(dates: string[]): PriceSeries {
  const rows = dates.map((date) => {
    const days = Math.max(
      0,
      Math.round(
        (Date.UTC(
          Number(date.slice(0, 4)),
          Number(date.slice(5, 7)) - 1,
          Number(date.slice(8, 10)),
        ) -
          Date.UTC(2020, 0, 1)) /
          86400000,
      ),
    );
    const v = 1_000_000 * Math.pow(1 + TIEN_GUI_LAI_CO_DINH, days / 365);
    return {
      date,
      ticker: "TIEN_GUI",
      close: v,
      open: v,
      high: v,
      low: v,
      volume: 0,
    };
  });
  return { ticker: "TIEN_GUI", rows };
}

/** Midpoint mỗi lớp (theo dải), loại lớp bị ràng buộc, chuẩn hoá về 100 */
function weightsFor(t: J2Template, excluded: Set<J2AssetClass>): Array<{ assetClass: J2AssetClass; label: string; weight: number }> {
  const raw = t.ranges
    .filter((r) => !excluded.has(r.assetClass))
    .map((r) => ({ assetClass: r.assetClass, label: r.label, weight: (r.min + r.max) / 2 }));
  const sum = raw.reduce((s, x) => s + x.weight, 0);
  return raw.map((x) => ({
    ...x,
    weight: Number(((x.weight / sum) * 100).toFixed(4)),
  }));
}

/** Hồi phục: số phiên từ đáy maxDD tới khi vượt lại đỉnh cũ (null nếu chưa) */
function recoveryDaysFromEquity(equity: Array<{ date: string; value: number }>): number | null {
  let peak = equity[0]?.value ?? 0;
  let troughIdx = 0;
  let maxDD = 0;
  for (let i = 0; i < equity.length; i++) {
    if (equity[i]!.value > peak) {
      peak = equity[i]!.value;
    }
    const dd = (peak - equity[i]!.value) / peak;
    if (dd > maxDD) {
      maxDD = dd;
      troughIdx = i;
    }
  }
  const peakValueAtTrough = equity
    .slice(0, troughIdx + 1)
    .reduce((m, p) => Math.max(m, p.value), 0);
  for (let i = troughIdx + 1; i < equity.length; i++) {
    if (equity[i]!.value >= peakValueAtTrough) {
      // đếm phiên (điểm equity) từ đáy tới phục hồi
      return i - troughIdx;
    }
  }
  return null; // chưa hồi phục trong cửa sổ
}

function metricsOf(report: BacktestReport): {
  cagr: number;
  volatility: number;
  maxDrawdown: number;
  sharpe: number | null;
  recoveryDays: number | null;
} {
  return {
    cagr: report.cagr,
    volatility: report.volatility,
    maxDrawdown: report.maxDrawdown,
    sharpe: report.sharpe,
    recoveryDays: recoveryDaysFromEquity(report.equityCurve),
  };
}

export interface J2PerClass {
  assetClass: J2AssetClass;
  label: string;
  weight: number;
  metrics: ReturnType<typeof metricsOf>;
}

export interface TemplateBacktestResult {
  bandId: InvestorBandId;
  bandLabel: string;
  name: string;
  /** Dải % gốc của template (chưa loại ràng buộc) */
  ranges: AllocationRange[];
  /** Trọng số thực chạy backtest (midpoint đã chuẩn hoá + loại lớp) */
  weights: Array<{ assetClass: J2AssetClass; label: string; weight: number }>;
  /** Lớp bị loại do ràng buộc J1 */
  excludedClasses: J2AssetClass[];
  /** Note ràng buộc không loại lớp (vd "không cổ phiếu đơn lẻ" — đã dùng index proxy) */
  constraintNotes: string[];
  metrics: ReturnType<typeof metricsOf>;
  /** Đóng góp từng lớp (backtest 100% đơn lớp cùng cửa sổ) */
  perClass: J2PerClass[];
  assumptions: string[];
  limitations: string[];
  pastLabel: string;
  disclaimer: string;
}

/**
 * runTemplateBacktests — backtest 5 template trên priceData hiện có.
 * Pure (priceData truyền vào; KHÔNG fetch, KHÔNG DB).
 */
export function runTemplateBacktests(
  priceData: Map<string, PriceSeries>,
  constraints: string[] = [],
): TemplateBacktestResult[] {
  const excludedAll = new Set(classesExcludedByConstraints(constraints));
  const notesAll: string[] = [];
  if (constraints.some((c) => c.toLowerCase().includes("cổ phiếu đơn lẻ"))) {
    notesAll.push(
      'Ràng buộc "không cổ phiếu đơn lẻ": template dùng chỉ số tổng thị trường làm proxy — không chứa cổ phiếu đơn lẻ.',
    );
  }

  const prepared = prepareJ2Data(priceData);

  const assetMap: Record<string, string> = {
    tien_gui: "TIEN_GUI",
    vang: "GC=F",
    co_phieu_vn: "VNINDEX",
    co_phieu_my: "GSPC",
    crypto: "BTC",
  };

  // Đóng góp từng lớp — backtest 100% đơn lớp (chạy 1 lần, dùng chung)
  const perClassCache = new Map<J2AssetClass, J2PerClass>();
  for (const ac of Object.keys(assetMap) as J2AssetClass[]) {
    const single = new Map(prepared);
    for (const other of Object.keys(assetMap) as J2AssetClass[]) {
      if (other !== ac) single.delete(assetMap[other]!);
    }
    const report = runBacktest(
      {
        assetMap: { [ac]: assetMap[ac]! },
        allocations: [{ assetClass: ac, weight: 1 }],
        rebalance: { frequency: "none" },
        fees: { rate: 0 },
        period: J2_BACKTEST_PERIOD,
        initialCapital: 1_000_000_000,
      },
      single,
    );
    perClassCache.set(ac, {
      assetClass: ac,
      label: ALLOCATION_TEMPLATES[0]!.ranges.find((r) => r.assetClass === ac)!.label,
      weight: 1,
      metrics: metricsOf(report),
    });
  }

  const results: TemplateBacktestResult[] = [];
  for (const t of ALLOCATION_TEMPLATES) {
    const excluded = new Set(
      [...excludedAll].filter((ac) => t.ranges.some((r) => r.assetClass === ac)),
    );
    const weights = weightsFor(t, excluded);
    const report = runBacktest(
      {
        assetMap,
        allocations: weights.map((w) => ({ assetClass: w.assetClass, weight: w.weight / 100 })),
        rebalance: { frequency: "annual" },
        fees: { rate: 0.0015 },
        period: J2_BACKTEST_PERIOD,
        initialCapital: 1_000_000_000,
      },
      prepared,
    );
    results.push({
      bandId: t.bandId,
      bandLabel: t.bandLabel,
      name: t.name,
      ranges: t.ranges,
      weights,
      excludedClasses: [...excluded],
      constraintNotes: [...notesAll],
      metrics: metricsOf(report),
      perClass: weights.map(
        (w) => perClassCache.get(w.assetClass)!,
      ),
      assumptions: [...J2_GIA_DINH],
      limitations: [...J2_GIOI_HAN],
      pastLabel: J2_PAST_LABEL,
      disclaimer: J2_DISCLAIMER,
    });
  }
  return results;
}
