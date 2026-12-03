/**
 * Chỉ báo BỐI CẢNH theo lớp tài sản (nghiên cứu 03/12 — docs/research-chi-bao-va-danh-muc-theo-khau-vi-2026-12-03.md).
 * 3 chỉ báo qua kiểm tra ngoài mẫu; mỗi cái chỉ dịch tối đa 5 điểm % GIỮA lớp liên quan và tiền gửi,
 * rồi kẹp vào dải bậc (clampToRanges). KHÔNG tín hiệu mua/bán; mặc định chỉ HIỂN THỊ (xem trước).
 *
 *   vix_cao      VIX > 25                      → cổ phiếu VN −2,5, cổ phiếu Mỹ −2,5, tiền gửi +5
 *   vn_duoi_ma200 VN-Index < trung bình 200 phiên → cổ phiếu VN −5, tiền gửi +5 (chỉ chiều phòng thủ)
 *   usd_tang     USD/VND tăng > 2% trong ~6 tháng (126 phiên) → vàng +5, tiền gửi −5
 * Chỉ dùng dữ liệu đến phiên gần nhất có sẵn (không nhìn trước). PURE.
 */
import type { PriceSeries } from "@smart-invest/shared";
import type { J2AssetClass, AllocationRange } from "./allocation-templates.js";
import { clampToRanges } from "./gri-tilt.js";

export const VIX_THRESHOLD = 25;
export const MA_WINDOW = 200;
export const USD_LOOKBACK = 126;
export const USD_THRESHOLD = 0.02;
/** Dữ liệu cũ hơn số ngày này → chỉ báo "không đủ tin cậy", không nghiêng */
export const CONTEXT_STALE_DAYS = 10;

export type ContextIndicatorId = "vix_cao" | "vn_duoi_ma200" | "usd_tang";

export interface ContextIndicator {
  id: ContextIndicatorId;
  label: string;
  /** Giá trị hiện tại (VIX; VN-Index/MA200 − 1; % thay đổi USD/VND) */
  value: number | null;
  threshold: number;
  asOf: string | null;
  active: boolean;
  stale: boolean;
  deltas: Array<{ assetClass: J2AssetClass; delta: number }>;
  /** Câu mô tả có số (trung tính) */
  text: string;
  /** Kết quả quá khứ ngắn gọn từ nghiên cứu */
  evidence: string;
}

export const CONTEXT_DISCLAIMER =
  "Chỉ báo bối cảnh chỉ dịch tỷ trọng tối đa 5 điểm % trong dải bạn đã chọn; nghiên cứu 2020–2025 cho thấy hiệu quả nhỏ và không chắc chắn. Không phải tư vấn đầu tư.";

const num = (x: number, d = 1) => x.toFixed(d).replace(".", ",");
function closes(s: PriceSeries | undefined): Array<{ date: string; close: number }> {
  if (!s) return [];
  return [...s.rows].filter((r) => r.close > 0).sort((a, b) => a.date.localeCompare(b.date)).map((r) => ({ date: r.date, close: r.close }));
}
function ageDays(date: string | null, now: Date): number {
  return date ? (now.getTime() - Date.parse(date + "T00:00:00Z")) / 86_400_000 : Infinity;
}

export function computeContextIndicators(priceData: Map<string, PriceSeries>, now: Date = new Date()): ContextIndicator[] {
  const out: ContextIndicator[] = [];

  const vix = closes(priceData.get("VIX") ?? priceData.get("^VIX"));
  const v = vix[vix.length - 1];
  {
    const asOf = v?.date ?? null;
    const stale = ageDays(asOf, now) > CONTEXT_STALE_DAYS;
    const active = !!v && !stale && v.close > VIX_THRESHOLD;
    out.push({
      id: "vix_cao",
      label: "Biến động kỳ vọng thị trường Mỹ (VIX)",
      value: v?.close ?? null,
      threshold: VIX_THRESHOLD,
      asOf,
      active,
      stale,
      deltas: [
        { assetClass: "co_phieu_vn", delta: -2.5 },
        { assetClass: "co_phieu_my", delta: -2.5 },
        { assetClass: "tien_gui", delta: 5 },
      ],
      text: v
        ? `VIX ${num(v.close)} (phiên ${v.date}) ${v.close > VIX_THRESHOLD ? ">" : "≤"} ngưỡng ${VIX_THRESHOLD}${active ? ": cổ phiếu −5 điểm %, tiền gửi +5." : "."}`
        : "Chưa có dữ liệu VIX.",
      evidence: "2020–2025: giảm sụt giảm sâu nhất trung bình 1,3 điểm %, Sharpe cao hơn ở cả 5 bậc; kết luận giữ nguyên với ngưỡng 20–35.",
    });
  }

  const vn = closes(priceData.get("VNINDEX"));
  {
    const last = vn[vn.length - 1];
    const asOf = last?.date ?? null;
    const stale = ageDays(asOf, now) > CONTEXT_STALE_DAYS;
    let gap: number | null = null;
    if (vn.length >= MA_WINDOW) {
      const ma = vn.slice(-MA_WINDOW).reduce((s, r) => s + r.close, 0) / MA_WINDOW;
      gap = last!.close / ma - 1;
    }
    const active = gap !== null && !stale && gap < 0;
    out.push({
      id: "vn_duoi_ma200",
      label: "Xu hướng cổ phiếu VN (VN-Index so trung bình 200 phiên)",
      value: gap,
      threshold: 0,
      asOf,
      active,
      stale,
      deltas: [
        { assetClass: "co_phieu_vn", delta: -5 },
        { assetClass: "tien_gui", delta: 5 },
      ],
      text:
        gap === null
          ? "Chưa đủ 200 phiên VN-Index."
          : `VN-Index ${gap < 0 ? "thấp" : "cao"} hơn trung bình 200 phiên ${num(Math.abs(gap) * 100)}% (phiên ${asOf})${active ? ": cổ phiếu VN −5 điểm %, tiền gửi +5." : " — không nghiêng (chỉ áp chiều phòng thủ)."}`,
      evidence: "2020–2025: Sharpe cao hơn ở cả 5 bậc, giữ nguyên với trung bình 100–250 phiên; không có tín hiệu trong cú sụt 2020 (chưa đủ 200 phiên).",
    });
  }

  const usd = closes(priceData.get("USDVND") ?? priceData.get("VND=X"));
  {
    const last = usd[usd.length - 1];
    const asOf = last?.date ?? null;
    const stale = ageDays(asOf, now) > CONTEXT_STALE_DAYS;
    let chg: number | null = null;
    if (usd.length > USD_LOOKBACK) chg = last!.close / usd[usd.length - 1 - USD_LOOKBACK]!.close - 1;
    const active = chg !== null && !stale && chg > USD_THRESHOLD + 1e-9; // +1e-9: đúng 2% không tính là vượt (sai số dấu phẩy động)
    out.push({
      id: "usd_tang",
      label: "Tỷ giá USD/VND 6 tháng",
      value: chg,
      threshold: USD_THRESHOLD,
      asOf,
      active,
      stale,
      deltas: [
        { assetClass: "vang", delta: 5 },
        { assetClass: "tien_gui", delta: -5 },
      ],
      text:
        chg === null
          ? "Chưa đủ dữ liệu tỷ giá 6 tháng."
          : `USD/VND ${chg >= 0 ? "+" : "−"}${num(Math.abs(chg) * 100)}% trong ~6 tháng (đến ${asOf}) ${active ? ">" : "≤"} ngưỡng +${num(USD_THRESHOLD * 100, 0)}%${active ? ": vàng +5 điểm %, tiền gửi −5." : "."}`,
      evidence: "2020–2025: Sharpe +0,04 trong mẫu, +0,01 ngoài mẫu, +0,16 năm 2026 — hiệu quả nhỏ.",
    });
  }
  for (const i of out) if (i.stale && i.asOf) i.text += ` Dữ liệu cũ hơn ${CONTEXT_STALE_DAYS} ngày — không nghiêng.`;
  return out;
}

/** Áp các chỉ báo đang bật lên weights (tổng 100) rồi kẹp vào dải bậc. Lớp không có trong weights bị bỏ qua. */
export function applyContextTilts(
  weights: Array<{ assetClass: J2AssetClass; weight: number }>,
  indicators: ContextIndicator[],
  ranges: Array<Pick<AllocationRange, "assetClass" | "min" | "max">>,
): Array<{ assetClass: J2AssetClass; weight: number }> {
  const has = new Set(weights.map((w) => w.assetClass));
  const delta = new Map<J2AssetClass, number>();
  for (const ind of indicators) {
    if (!ind.active) continue;
    const ds = ind.deltas.filter((d) => has.has(d.assetClass));
    // giữ tổng 0: nếu thiếu lớp (vd bị loại theo ràng buộc) thì bù vào tiền gửi
    const sum = ds.reduce((s, d) => s + d.delta, 0);
    for (const d of ds) delta.set(d.assetClass, (delta.get(d.assetClass) ?? 0) + d.delta);
    if (Math.abs(sum) > 1e-9 && has.has("tien_gui")) delta.set("tien_gui", (delta.get("tien_gui") ?? 0) - sum);
  }
  const moved = weights.map((w) => ({ ...w, weight: Math.max(0, w.weight + (delta.get(w.assetClass) ?? 0)) }));
  const s = moved.reduce((a, x) => a + x.weight, 0);
  return clampToRanges(moved.map((x) => ({ ...x, weight: (x.weight / s) * 100 })), ranges);
}
