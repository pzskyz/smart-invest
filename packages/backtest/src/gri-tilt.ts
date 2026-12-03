/**
 * B3-N50 — Bộ J J3: Quy tắc nghiêng phân bổ theo GRI CÓ LÝ DO (engine PURE).
 *
 * Dùng: griBand/griBandId (L4 — B3-N45), stale fields (L2 — B3-N43),
 * ALLOCATION_TEMPLATES + prepareJ2Data/runJ2Weights (J2 — B3-N49).
 *
 * Bảng quy tắc theo band HIỆN TẠI (dải % theo LOẠI — KHÔNG khuyến nghị giao
 * dịch cụ thể, KHÔNG tên mã/sản phẩm):
 *   - Nguy cơ cao [51,76): giảm cổ phiếu VN −6 điểm %, cổ phiếu Mỹ −4 điểm %
 *     (tổng cổ phiếu −10); tăng tiền gửi +6, vàng +4.
 *   - Khủng hoảng [76,100]: phòng thủ mạnh hơn — giảm cổ phiếu VN −10, Mỹ
 *     −10 (tổng −20); tăng tiền gửi +12, vàng +8.
 *   - An toàn / Cảnh giác: KHÔNG nghiêng (giữ template).
 *
 * Guard: GRI STALE → KHÔNG nghiêng (dữ liệu cũ không đủ tin cậy để nghiêng —
 * reason ghi rõ); công tắc enabled=false → không nghiêng.
 *
 * Output: weights điều chỉnh + reasons (mỗi quy tắc 1 lý do) + backtest
 * CÓ/KHÔNG quy tắc 2020–2025 (metrics minh bạch "quy tắc này làm gì trong
 * quá khứ" — pattern J2). KHÔNG Postgres/UI/API.
 */

import { runJ2Weights, prepareJ2Data, ALLOCATION_TEMPLATES, J2_DISCLAIMER, J2_PAST_LABEL } from "./allocation-templates.js";
import type { J2AssetClass } from "./allocation-templates.js";
import type { InvestorBandId } from "./investor-profile.js";
import type { PriceSeries } from "@smart-invest/shared";
import type { GriBandId } from "@smart-invest/shared";

export interface GriTiltRule {
  bandId: GriBandId;
  assetClass: J2AssetClass;
  /** Điểm % điều chỉnh (âm = giảm, dương = tăng) */
  delta: number;
  /** Lý do từng quy tắc — hiển thị minh bạch */
  reason: string;
}

/**
 * Bảng quy tắc nghiêng — HẰNG EXPORT. Deltas đối xứng (tổng = 0) nên tổng
 * trọng số luôn giữ 100.
 */
export const GRI_TILT_RULES: GriTiltRule[] = [
  {
    bandId: "nguy_co_cao",
    assetClass: "co_phieu_vn",
    delta: -6,
    reason:
      "GRI band Nguy cơ cao [51,76): giảm cổ phiếu VN 6 điểm % — giảm phần tài sản nhạy cảm rủi ro toàn cầu khi chỉ số rủi ro ở vùng cao.",
  },
  {
    bandId: "nguy_co_cao",
    assetClass: "co_phieu_my",
    delta: -4,
    reason:
      "GRI band Nguy cơ cao [51,76): giảm cổ phiếu Mỹ 4 điểm % — cùng lý do giảm mức nhạy cảm thị trường.",
  },
  {
    bandId: "nguy_co_cao",
    assetClass: "tien_gui",
    delta: 6,
    reason:
      "GRI band Nguy cơ cao [51,76): tăng tiền gửi 6 điểm % — giữ phần trọng lượng vừa giảm trong lớp an toàn.",
  },
  {
    bandId: "nguy_co_cao",
    assetClass: "vang",
    delta: 4,
    reason:
      "GRI band Nguy cơ cao [51,76): tăng vàng 4 điểm % — lớp trú ẩn truyền thống khi rủi ro cao.",
  },
  {
    bandId: "khung_hoang",
    assetClass: "co_phieu_vn",
    delta: -10,
    reason:
      "GRI band Khủng hoảng [76,100]: giảm cổ phiếu VN 10 điểm % — phòng thủ mạnh hơn khi rủi ro ở mức khủng hoảng.",
  },
  {
    bandId: "khung_hoang",
    assetClass: "co_phieu_my",
    delta: -10,
    reason:
      "GRI band Khủng hoảng [76,100]: giảm cổ phiếu Mỹ 10 điểm % — phòng thủ mạnh hơn trên cả 2 trụ cổ phiếu.",
  },
  {
    bandId: "khung_hoang",
    assetClass: "tien_gui",
    delta: 12,
    reason:
      "GRI band Khủng hoảng [76,100]: tăng tiền gửi 12 điểm % — ưu tiên thanh khoản và an toàn vốn.",
  },
  {
    bandId: "khung_hoang",
    assetClass: "vang",
    delta: 8,
    reason:
      "GRI band Khủng hoảng [76,100]: tăng vàng 8 điểm % — tăng lớp trú ẩn tương xứng mức phòng thủ.",
  },
];

export interface GriTiltInput {
  /** Bậc hồ sơ J1 (chọn template J2 tương ứng) */
  bandId: InvestorBandId;
  /** GRI band hiện tại (từ griBand — L4) */
  griBandId: GriBandId;
  /** GRI stale (L2) — true → KHÔNG nghiêng */
  stale?: boolean;
  /** Công tắc — mặc định true; false → không nghiêng */
  enabled?: boolean;
  /** Constraints J1 (vd 'không crypto') */
  constraints?: string[];
  /** Dataset hiện có (research/data — KHÔNG fetch mới) */
  priceData: Map<string, PriceSeries>;
}

export interface GriTiltResult {
  applied: boolean;
  bandId: InvestorBandId;
  griBandId: GriBandId;
  /** Weights template gốc (midpoint chuẩn hoá — như J2) */
  originalWeights: Array<{ assetClass: J2AssetClass; weight: number }>;
  /** Weights sau nghiêng (= gốc khi không áp) */
  adjustedWeights: Array<{ assetClass: J2AssetClass; weight: number }>;
  /** Mỗi quy tắc đã áp 1 lý do; không áp → lý do guard */
  reasons: string[];
  /** Backtest KHÔNG nghiêng (template gốc) */
  backtestWithout: { cagr: number; volatility: number; maxDrawdown: number; sharpe: number | null };
  /** Backtest CÓ nghiêng (= without khi không áp) */
  backtestWith: { cagr: number; volatility: number; maxDrawdown: number; sharpe: number | null };
  /** Lớp bị loại do constraints J1 (truyền tiếp cho truy vấn per-class) */
  excludedClasses: J2AssetClass[];
  pastLabel: string;
  disclaimer: string;
}

/** Weights midpoint của template bậc (loại lớp theo constraints — logic J2) */
function templateWeights(bandId: InvestorBandId, constraints: string[]): {
  weights: Array<{ assetClass: J2AssetClass; weight: number }>;
  templateLabel: string;
} {
  const t = ALLOCATION_TEMPLATES.find((x) => x.bandId === bandId)!;
  const excluded = new Set(classesExcluded(constraints));
  const raw = t.ranges
    .filter((r) => !excluded.has(r.assetClass))
    .map((r) => ({ assetClass: r.assetClass, weight: (r.min + r.max) / 2 }));
  const sum = raw.reduce((s, x) => s + x.weight, 0);
  return {
    weights: raw.map((x) => ({ assetClass: x.assetClass, weight: Number(((x.weight / sum) * 100).toFixed(4)) })),
    templateLabel: t.name,
  };
}

function classesExcluded(constraints: string[]): J2AssetClass[] {
  const out: J2AssetClass[] = [];
  for (const c of constraints) {
    if (c.toLowerCase().includes("crypto")) out.push("crypto");
  }
  return out;
}

/**
 * applyGriTilt — áp bảng quy tắc lên weights template. PURE.
 * Clamp ≥0 + chuẩn hoá lại 100 (deltas đối xứng nên thông thường không đổi).
 */
export function applyGriTilt(
  weights: Array<{ assetClass: J2AssetClass; weight: number }>,
  griBandId: GriBandId,
): { weights: Array<{ assetClass: J2AssetClass; weight: number }>; rules: GriTiltRule[] } {
  const rules = GRI_TILT_RULES.filter((r) => r.bandId === griBandId);
  if (rules.length === 0) return { weights, rules: [] };
  const adjusted = weights.map((w) => {
    const rule = rules.find((r) => r.assetClass === w.assetClass);
    return { ...w, weight: Math.max(0, w.weight + (rule?.delta ?? 0)) };
  });
  const sum = adjusted.reduce((s, x) => s + x.weight, 0);
  const normalized = adjusted.map((x) => ({
    ...x,
    weight: Number(((x.weight / sum) * 100).toFixed(4)),
  }));
  return { weights: normalized, rules };
}

/**
 * Kẹp weights (tổng 100) vào dải [min, max] của từng lớp, GIỮ tổng 100: kẹp → phần thừa/thiếu
 * chia cho các lớp còn chỗ theo tỷ lệ khoảng trống, lặp tới khi ổn định. Lớp không có dải → [0, 100].
 * Dải không khả thi (Σmin > 100 hoặc Σmax < 100) → kẹp hết mức có thể rồi chuẩn hoá. PURE.
 */
export function clampToRanges(
  weights: Array<{ assetClass: J2AssetClass; weight: number }>,
  ranges: Array<{ assetClass: J2AssetClass; min: number; max: number }>,
): Array<{ assetClass: J2AssetClass; weight: number }> {
  const lim = (c: J2AssetClass) => ranges.find((r) => r.assetClass === c) ?? { min: 0, max: 100 };
  let w = weights.map((x) => ({ ...x }));
  for (let iter = 0; iter < 50; iter++) {
    w = w.map((x) => ({ ...x, weight: Math.min(lim(x.assetClass).max, Math.max(lim(x.assetClass).min, x.weight)) }));
    const diff = 100 - w.reduce((s, x) => s + x.weight, 0);
    if (Math.abs(diff) < 1e-9) break;
    const slack = w.map((x) => (diff > 0 ? lim(x.assetClass).max - x.weight : x.weight - lim(x.assetClass).min));
    const total = slack.reduce((s, v) => s + Math.max(0, v), 0);
    if (total <= 1e-12) {
      const sum = w.reduce((s, x) => s + x.weight, 0);
      w = w.map((x) => ({ ...x, weight: sum > 0 ? (x.weight / sum) * 100 : 0 }));
      break;
    }
    w = w.map((x, i) => ({ ...x, weight: x.weight + (diff * Math.max(0, slack[i]!)) / total }));
  }
  return w.map((x) => ({ ...x, weight: Number(x.weight.toFixed(4)) }));
}

/**
 * runGriTilt — đầy đủ: guard stale/công tắc → apply → KẸP vào dải bậc → backtest có/không.
 */
export function runGriTilt(input: GriTiltInput): GriTiltResult {
  const { bandId, griBandId, stale = false, enabled = true, constraints = [], priceData } = input;
  const { weights: originalWeights } = templateWeights(bandId, constraints);
  const reasons: string[] = [];
  let applied = false;
  let adjustedWeights = originalWeights;

  if (!enabled) {
    reasons.push("Công tắc nghiêng theo GRI đang TẮT — giữ template gốc.");
  } else if (stale) {
    reasons.push(
      "GRI dữ liệu cũ (stale) — không đủ tin cậy để nghiêng; giữ template gốc (L2).",
    );
  } else {
    const { weights, rules } = applyGriTilt(originalWeights, griBandId);
    if (rules.length === 0) {
      reasons.push(
        `GRI band ${griBandId} (An toàn/Cảnh giác) — không quy tắc nghiêng, giữ template gốc.`,
      );
    } else {
      applied = true;
      const ranges = ALLOCATION_TEMPLATES.find((x) => x.bandId === bandId)!.ranges;
      adjustedWeights = clampToRanges(weights, ranges);
      reasons.push(...rules.map((r) => r.reason));
      const clipped = adjustedWeights.filter((a) => Math.abs(a.weight - (weights.find((x) => x.assetClass === a.assetClass)?.weight ?? a.weight)) > 0.05);
      if (clipped.length > 0) {
        reasons.push(
          `Kẹp vào dải của bậc hồ sơ: ${clipped
            .map((a) => {
              const r = ranges.find((x) => x.assetClass === a.assetClass);
              return `${r?.label ?? a.assetClass} ${a.weight.toFixed(1).replace(".", ",")}% (dải ${r?.min ?? 0}–${r?.max ?? 100}%)`;
            })
            .join("; ")} — nghiêng theo GRI không đưa tỷ trọng ra ngoài dải bạn đã chọn.`,
        );
      }
    }
  }

  const prepared = prepareJ2Data(priceData);
  const btWithout = runJ2Weights(prepared, originalWeights);
  const btWith = runJ2Weights(prepared, adjustedWeights);
  const strip = (r: { cagr: number; volatility: number; maxDrawdown: number; sharpe: number | null }) => ({
    cagr: r.cagr,
    volatility: r.volatility,
    maxDrawdown: r.maxDrawdown,
    sharpe: r.sharpe,
  });

  return {
    applied,
    bandId,
    griBandId,
    originalWeights,
    adjustedWeights,
    reasons,
    backtestWithout: strip(btWithout),
    backtestWith: strip(btWith),
    excludedClasses: classesExcluded(constraints),
    pastLabel: J2_PAST_LABEL,
    disclaimer: J2_DISCLAIMER,
  };
}
