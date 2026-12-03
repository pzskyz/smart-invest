/**
 * J4 — Gap analysis TOÀN gia sản vs "Phân bổ của TÔI" (engine PURE).
 *
 * Input: holdings theo asset_class (giá trị VND ĐÃ quy đổi — lấy từ B3-N32, engine KHÔNG tự
 * quy đổi) + mẫu phân bổ J2 (dải %, tỷ trọng giữa dải) + (tuỳ chọn) kết quả nghiêng GRI J3.
 *
 * - 10 asset_class của DB → 5 lớp J2 (bảng J4_ASSET_CLASS_MAPPING, hằng export):
 *     tiền mặt/tiết kiệm → tien_gui · vàng → vang · crypto → crypto
 *     chứng khoán VND → co_phieu_vn · chứng khoán USD → co_phieu_my (GIẢ ĐỊNH theo tiền tệ)
 *     BĐS / phương tiện / bảo hiểm / cho vay-phải thu / khác → nhóm "ngoài phạm vi" (hiện riêng)
 *     nợ phải trả → hiện riêng, KHÔNG trừ vào mẫu số.
 * - Mẫu số = tổng giá trị 5 lớp trong phạm vi.
 * - Mỗi lớp: tỷ trọng hiện tại, dải, tỷ trọng giữa dải, lệch (điểm %) so với MÉP GẦN NHẤT của dải
 *   (trong dải → 0), quy ra VND, cờ "lệch > 5 điểm %".
 * - Nghiêng GRI bật (applied): dải và mục tiêu của từng lớp dịch theo (tỷ trọng sau − trước nghiêng).
 *
 * Wording: "lệch so với phân bổ BẠN chọn", chỉ nói về LOẠI tài sản — không tên mã/quỹ/sản phẩm,
 * không từ mua/bán/nên/khuyến nghị. KHÔNG DB, KHÔNG I/O.
 */

import type { J2AssetClass } from "./allocation-templates.js";

export type GapOutsideGroup = "bat_dong_san" | "phuong_tien" | "bao_hiem" | "cho_vay_phai_thu" | "khac";

export type GapMappingTarget =
  | { kind: "layer"; layer: J2AssetClass }
  | { kind: "outside"; group: GapOutsideGroup }
  | { kind: "liability" };

export interface GapMappingRule {
  /** asset_class.code trong DB */
  assetClassCode: string;
  /** Tiền tệ áp dụng: "VND" | "USD" | "*" (mọi tiền tệ) */
  currency: "VND" | "USD" | "*";
  target: GapMappingTarget;
  /** Ghi chú hiển thị trong "why" */
  note: string;
}

/** Bảng mapping — HẰNG EXPORT (test khẳng định đủ 10 class). Thứ tự quan trọng: luật cụ thể trước "*". */
export const J4_ASSET_CLASS_MAPPING: GapMappingRule[] = [
  { assetClassCode: "cash", currency: "*", target: { kind: "layer", layer: "tien_gui" }, note: "Tiền mặt / tiết kiệm tính vào lớp tiền gửi." },
  { assetClassCode: "gold", currency: "*", target: { kind: "layer", layer: "vang" }, note: "Vàng / kim khí quý tính vào lớp vàng." },
  { assetClassCode: "crypto", currency: "*", target: { kind: "layer", layer: "crypto" }, note: "Crypto tính vào lớp crypto." },
  { assetClassCode: "securities", currency: "USD", target: { kind: "layer", layer: "co_phieu_my" }, note: "GIẢ ĐỊNH theo tiền tệ: chứng khoán định giá bằng USD tính vào lớp cổ phiếu Mỹ." },
  { assetClassCode: "securities", currency: "*", target: { kind: "layer", layer: "co_phieu_vn" }, note: "GIẢ ĐỊNH theo tiền tệ: chứng khoán định giá bằng VND tính vào lớp cổ phiếu VN." },
  { assetClassCode: "real_estate", currency: "*", target: { kind: "outside", group: "bat_dong_san" }, note: "Bất động sản nằm ngoài phạm vi phân bổ — hiển thị riêng." },
  { assetClassCode: "vehicle", currency: "*", target: { kind: "outside", group: "phuong_tien" }, note: "Phương tiện nằm ngoài phạm vi phân bổ — hiển thị riêng." },
  { assetClassCode: "insurance", currency: "*", target: { kind: "outside", group: "bao_hiem" }, note: "Bảo hiểm nằm ngoài phạm vi phân bổ — hiển thị riêng." },
  { assetClassCode: "loan_receivable", currency: "*", target: { kind: "outside", group: "cho_vay_phai_thu" }, note: "Khoản cho vay / phải thu nằm ngoài phạm vi phân bổ — hiển thị riêng." },
  { assetClassCode: "other", currency: "*", target: { kind: "outside", group: "khac" }, note: "Tài sản khác nằm ngoài phạm vi phân bổ — hiển thị riêng." },
  { assetClassCode: "debt", currency: "*", target: { kind: "liability" }, note: "Nợ phải trả hiển thị riêng, KHÔNG trừ vào mẫu số của phân bổ." },
];

export const OUTSIDE_GROUP_LABELS: Record<GapOutsideGroup, string> = {
  bat_dong_san: "bất động sản",
  phuong_tien: "phương tiện",
  bao_hiem: "bảo hiểm",
  cho_vay_phai_thu: "khoản cho vay / phải thu",
  khac: "tài sản khác",
};

/** Ngưỡng cờ lệch (điểm %) — spec J4. */
export const GAP_FLAG_THRESHOLD = 5;

export const GAP_DISCLAIMER =
  "So sánh tham khảo dựa trên số liệu bạn nhập — KHÔNG phải tư vấn đầu tư.";

export interface GapHolding {
  /** asset_class.code */
  assetClassCode: string;
  /** Tiền tệ gốc của tài sản (để phân biệt chứng khoán VND/USD) */
  currency: string;
  /** Giá trị đã quy đổi VND (từ B3-N32); ≤ 0 bị bỏ qua */
  amountVND: number;
}

export interface GapTemplateInput {
  ranges: Array<{ assetClass: J2AssetClass; label: string; min: number; max: number }>;
  /** Tỷ trọng giữa dải đã chuẩn hoá (đã loại lớp bị ràng buộc) — lớp vắng mặt = bị loại */
  weights: Array<{ assetClass: J2AssetClass; weight: number }>;
}

export interface GapTiltInput {
  applied: boolean;
  originalWeights: Array<{ assetClass: J2AssetClass; weight: number }>;
  adjustedWeights: Array<{ assetClass: J2AssetClass; weight: number }>;
}

export interface GapInput {
  holdings: GapHolding[];
  template: GapTemplateInput;
  tilt?: GapTiltInput;
  /** Tài sản không định giá được (tách riêng, không vào mẫu số) */
  unpriced?: { count: number; reason: string };
  /** Mặc định GAP_FLAG_THRESHOLD */
  threshold?: number;
}

export type GapStatus = "in_band" | "below" | "above";

export interface GapLayer {
  assetClass: J2AssetClass;
  label: string;
  amountVND: number;
  /** % hiện tại trên mẫu số trong phạm vi (0 khi mẫu số = 0) */
  currentPct: number;
  /** Dải hiệu lực (đã dịch theo nghiêng GRI nếu có) */
  range: { min: number; max: number };
  /** Tỷ trọng giữa dải hiệu lực (sau nghiêng nếu có); 0 nếu lớp bị loại */
  targetPct: number;
  excluded: boolean;
  status: GapStatus;
  /** Điểm % so với mép gần nhất của dải: >0 trên dải, <0 dưới dải, 0 trong dải */
  gapPoints: number;
  /** VND cần dịch chuyển để về mép gần nhất của dải, mẫu số giữ nguyên: >0 thêm, <0 bớt, 0 trong dải */
  adjustVND: number;
  flagged: boolean;
  /** Câu mô tả sẵn (chỉ LOẠI tài sản) */
  message: string;
}

export interface GapOutsideItem {
  group: GapOutsideGroup;
  label: string;
  amountVND: number;
}

export type GapState = "ok" | "empty" | "no_in_scope";

export interface GapResult {
  state: GapState;
  /** Mẫu số: tổng giá trị 5 lớp trong phạm vi (VND) */
  denominatorVND: number;
  layers: GapLayer[];
  outside: GapOutsideItem[];
  liabilities: { amountVND: number };
  unpriced: { count: number; reason: string } | null;
  tiltApplied: boolean;
  threshold: number;
  flaggedCount: number;
  mapping: Array<{ assetClassCode: string; currency: string; to: string; note: string }>;
  why: Array<{ subject: string; text: string }>;
  disclaimer: string;
}

/** Tìm luật mapping cho 1 holding (luật đầu tiên khớp mã + tiền tệ). Mã lạ → "khác". */
export function mapHolding(h: Pick<GapHolding, "assetClassCode" | "currency">): GapMappingTarget {
  const cur = h.currency.toUpperCase();
  for (const rule of J4_ASSET_CLASS_MAPPING) {
    if (rule.assetClassCode !== h.assetClassCode) continue;
    if (rule.currency === "*" || rule.currency === cur) return rule.target;
  }
  return { kind: "outside", group: "khac" };
}

const r1 = (x: number): number => Math.round(x * 10) / 10;
const vnd = (x: number): string => Math.round(Math.abs(x)).toLocaleString("vi-VN");
const num = (x: number): string => r1(x).toLocaleString("vi-VN");

function describeTarget(t: GapMappingRule["target"]): string {
  if (t.kind === "layer") return t.layer;
  if (t.kind === "outside") return `ngoài phạm vi: ${OUTSIDE_GROUP_LABELS[t.group]}`;
  return "nợ phải trả (hiển thị riêng)";
}

/**
 * computeAllocationGap — so gia sản thật với phân bổ đã chọn. PURE, deterministic.
 */
export function computeAllocationGap(input: GapInput): GapResult {
  const threshold = input.threshold ?? GAP_FLAG_THRESHOLD;
  const tilt = input.tilt?.applied ? input.tilt : undefined;

  // 1. Gom holdings theo lớp / nhóm ngoài phạm vi / nợ
  const layerAmount = new Map<J2AssetClass, number>();
  const outsideAmount = new Map<GapOutsideGroup, number>();
  let liabilityVND = 0;
  let anyHolding = false;
  for (const h of input.holdings) {
    if (!(h.amountVND > 0)) continue;
    anyHolding = true;
    const t = mapHolding(h);
    if (t.kind === "layer") layerAmount.set(t.layer, (layerAmount.get(t.layer) ?? 0) + h.amountVND);
    else if (t.kind === "outside") outsideAmount.set(t.group, (outsideAmount.get(t.group) ?? 0) + h.amountVND);
    else liabilityVND += h.amountVND;
  }
  const denom = [...layerAmount.values()].reduce((s, x) => s + x, 0);

  const outside: GapOutsideItem[] = [...outsideAmount.entries()].map(([group, amountVND]) => ({
    group,
    label: OUTSIDE_GROUP_LABELS[group],
    amountVND,
  }));
  const unpriced = input.unpriced && input.unpriced.count > 0 ? input.unpriced : null;

  // 2. Từng lớp
  const origW = new Map((input.tilt?.originalWeights ?? []).map((w) => [w.assetClass, w.weight]));
  const adjW = new Map((tilt?.adjustedWeights ?? []).map((w) => [w.assetClass, w.weight]));
  const baseW = new Map(input.template.weights.map((w) => [w.assetClass, w.weight]));

  const layers: GapLayer[] = input.template.ranges.map((r) => {
    const amount = layerAmount.get(r.assetClass) ?? 0;
    const excluded = !baseW.has(r.assetClass) && !adjW.has(r.assetClass);
    let min = r.min;
    let max = r.max;
    let target = baseW.get(r.assetClass) ?? 0;
    if (tilt && adjW.has(r.assetClass)) {
      const delta = (adjW.get(r.assetClass) ?? 0) - (origW.get(r.assetClass) ?? baseW.get(r.assetClass) ?? 0);
      min = Math.max(0, min + delta);
      max = Math.min(100, max + delta);
      target = adjW.get(r.assetClass) ?? target;
    }
    if (excluded) {
      min = 0;
      max = 0;
      target = 0;
    }
    const currentPct = denom > 0 ? (amount / denom) * 100 : 0;
    let status: GapStatus = "in_band";
    let gapPoints = 0;
    let edge = currentPct;
    if (denom > 0) {
      if (currentPct > max) {
        status = "above";
        gapPoints = currentPct - max;
        edge = max;
      } else if (currentPct < min) {
        status = "below";
        gapPoints = currentPct - min; // âm
        edge = min;
      }
    }
    const adjustVND = denom > 0 && status !== "in_band" ? (edge / 100) * denom - amount : 0;
    const flagged = Math.abs(gapPoints) > threshold;
    let message: string;
    if (denom === 0) {
      message = `Loại ${r.label}: chưa có giá trị trong phạm vi phân bổ để so sánh.`;
    } else if (status === "in_band") {
      message = `Loại ${r.label}: ${num(currentPct)}% — nằm trong dải ${excluded ? "0" : `${num(min)}–${num(max)}`}% bạn chọn.`;
    } else {
      const dir = status === "above" ? "trên" : "dưới";
      const need = status === "above" ? "bớt" : "thêm";
      message =
        `Loại ${r.label}: ${num(currentPct)}% — ${dir} dải ${num(min)}–${num(max)}% (lệch so với phân bổ BẠN chọn: ${num(Math.abs(gapPoints))} điểm %${excluded ? ", loại này đang bị loại theo ràng buộc của bạn" : ""}). ` +
        `Để về trong dải cần ${need} khoảng ${vnd(adjustVND)} VND ở loại này.`;
    }
    return {
      assetClass: r.assetClass,
      label: r.label,
      amountVND: amount,
      currentPct,
      range: { min, max },
      targetPct: target,
      excluded,
      status,
      gapPoints,
      adjustVND,
      flagged,
      message,
    };
  });

  const state: GapState = !anyHolding && !unpriced ? "empty" : denom === 0 ? "no_in_scope" : "ok";
  const flaggedCount = layers.filter((l) => l.flagged).length;

  const why: GapResult["why"] = [
    {
      subject: "Mẫu số",
      text: "Mẫu số là tổng giá trị 5 lớp trong phạm vi (tiền gửi, vàng, cổ phiếu VN, cổ phiếu Mỹ, crypto). Bất động sản, phương tiện, bảo hiểm, cho vay/phải thu, tài sản khác nằm ngoài và hiển thị riêng; nợ phải trả hiển thị riêng và KHÔNG trừ vào mẫu số.",
    },
    {
      subject: "Tỷ trọng hiện tại",
      text: "Tỷ trọng hiện tại = giá trị VND của lớp / mẫu số. Giá trị mỗi loại là VỐN ĐÃ BỎ VÀO (giá vốn ròng = tiền đã đưa vào trừ tiền đã rút ra), chưa theo giá thị trường, quy đổi VND (tài sản USD nhân tỷ giá gần nhất).",
    },
    {
      subject: "Lệch so với dải",
      text: `Lệch = số điểm % cách mép gần nhất của dải bạn chọn (trong dải = 0). Cờ lệch bật khi lệch lớn hơn ${threshold} điểm %.`,
    },
    {
      subject: "Số VND để về trong dải",
      text: "Số VND = (mép gần nhất của dải × mẫu số) − giá trị hiện tại của lớp, giữ nguyên mẫu số (dịch chuyển trong cùng phạm vi). Số dương là cần thêm, số âm là cần bớt.",
    },
    {
      subject: "Chứng khoán VND / USD",
      text: "GIẢ ĐỊNH theo tiền tệ: chứng khoán VND tính vào lớp cổ phiếu VN, chứng khoán USD tính vào lớp cổ phiếu Mỹ.",
    },
    {
      subject: "Nghiêng theo GRI",
      text: tilt
        ? "Nghiêng theo GRI đang BẬT và đã áp dụng: dải và mục tiêu của từng lớp được dịch theo điều chỉnh của quy tắc nghiêng."
        : "So với mẫu gốc (không có điều chỉnh nghiêng theo GRI đang áp dụng).",
    },
    ...(unpriced
      ? [{ subject: "Tài sản chưa định giá", text: `${unpriced.count} tài sản không định giá được (${unpriced.reason}) — tách riêng, KHÔNG tính vào mẫu số.` }]
      : []),
  ];

  return {
    state,
    denominatorVND: denom,
    layers,
    outside,
    liabilities: { amountVND: liabilityVND },
    unpriced,
    tiltApplied: Boolean(tilt),
    threshold,
    flaggedCount,
    mapping: J4_ASSET_CLASS_MAPPING.map((m) => ({
      assetClassCode: m.assetClassCode,
      currency: m.currency,
      to: describeTarget(m.target),
      note: m.note,
    })),
    why,
    disclaimer: GAP_DISCLAIMER,
  };
}
