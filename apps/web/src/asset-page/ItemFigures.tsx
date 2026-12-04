import { FORMAT_NUM, formatCompact, formatQty } from "./format";
import type { ItemSummary } from "./itemSummary";
import { formatMoney } from "./ValuePreview";

export interface ItemFiguresProps {
  summary: ItemSummary;
  currency: string;
  unit?: string | null;
  /** Tỷ trọng trong nhóm (%) theo giá trị quy đổi VND; null = chưa tính được. */
  weightPct: number | null;
  /** Chế độ dòng tiền (escrow/IRR) — hiện bộ chỉ số khác. */
  cashflow: boolean;
}

const BASIS_NOTE: Record<ItemSummary["basis"], string> = {
  price_snapshot: "giá thị trường đã lưu",
  revaluation: "lần định giá lại gần nhất",
  net_invested: "tạm theo vốn",
};

function Figure({ label, children, title }: { label: string; children: React.ReactNode; title?: string }) {
  return (
    <span title={title}>
      {label}: <span className="font-medium text-ink">{children}</span>
    </span>
  );
}

/** Dấu ▲/▼ + dấu +/− nói lên chiều lãi/lỗ; màu TRUNG TÍNH (không xanh/đỏ). */
export function formatPnl(pnl: number, pct: number | null, currency: string): string {
  const sign = pnl >= 0 ? "+" : "−";
  const arrow = pnl >= 0 ? "▲" : "▼";
  const pctText = pct !== null ? ` (${pct >= 0 ? "+" : "−"}${FORMAT_NUM.format(Math.abs(pct))}%)` : "";
  return `${arrow} ${sign}${formatMoney(Math.abs(pnl), currency)}${pctText}`;
}

/**
 * ItemFigures — dãy số của 1 tài sản (si-assets-2, D4):
 * SL · giá vốn bình quân · giá hiện tại · giá trị · lãi/lỗ so với giá vốn · tỷ trọng trong nhóm.
 * Mọi con số lấy từ `valueItem` (packages/shared) — cùng nguồn với API.
 */
export default function ItemFigures({ summary, currency, unit, weightPct, cashflow }: ItemFiguresProps) {
  const s = summary;
  const weight = weightPct !== null ? `${FORMAT_NUM.format(weightPct)}%` : "—";
  const hasPrice = s.basis !== "net_invested";

  if (cashflow) {
    return (
      <div className="mt-2 flex min-w-0 flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
        <Figure label="Vốn gốc">{s.costBasis > 0 ? formatCompact(s.costBasis, currency, unit) : "—"}</Figure>
        <Figure label="Dòng tiền đã thu">{s.totalCashflowReceived > 0 ? formatCompact(s.totalCashflowReceived, currency, unit) : "—"}</Figure>
        <Figure label="Số tháng vận hành">{s.monthsHeld > 0 ? s.monthsHeld : "—"}</Figure>
        <Figure label="ROI năm" title="Tỷ suất sinh lời năm đơn giản = (dòng tiền / vốn) × (12 / tháng)">
          {s.simpleROIAnnual !== null ? `${FORMAT_NUM.format(s.simpleROIAnnual)}%` : "—"}
        </Figure>
        <Figure label="IRR" title="Tỷ suất sinh lời nội bộ (XIRR) trên dòng vốn + dòng tiền có ngày">
          {s.irrEstimate !== null ? `${FORMAT_NUM.format(s.irrEstimate)}%` : "—"}
        </Figure>
        {hasPrice && <Figure label="Giá trị">{formatMoney(s.value, currency)}</Figure>}
        <Figure label="Tỷ trọng nhóm">{weight}</Figure>
      </div>
    );
  }

  if (s.qtyHeld <= 0 && s.costBasis <= 0) return null;

  return (
    <div className="mt-2 flex min-w-0 flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
      <Figure label="Đang giữ">
        {formatQty(String(s.qtyHeld))}
        {unit ? ` ${unit}` : ""}
      </Figure>
      <Figure label="Giá vốn TB">{s.avgCost > 0 ? FORMAT_NUM.format(s.avgCost) : "—"}</Figure>
      <Figure label="Giá hiện tại" title={BASIS_NOTE[s.basis]}>
        {s.price !== null ? FORMAT_NUM.format(s.price) : "— (chưa có giá)"}
      </Figure>
      <Figure label="Giá trị" title={BASIS_NOTE[s.basis]}>
        {formatMoney(s.value, currency)}
        {!hasPrice && <span className="font-normal text-ink-subtle"> (tạm theo vốn)</span>}
      </Figure>
      <Figure label="Lãi/lỗ so với giá vốn" title="Giá trị − giá vốn của phần đang giữ; chưa có giá hiện tại thì chưa tính">
        {s.pnl !== null ? formatPnl(s.pnl, s.pnlPct, currency) : "—"}
      </Figure>
      <Figure label="Tỷ trọng nhóm" title="Theo giá trị quy đổi VND của nhóm">
        {weight}
      </Figure>
    </div>
  );
}
