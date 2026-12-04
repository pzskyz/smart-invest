/**
 * B3-N37 — H2: card so lãi suất sổ tiết kiệm (bảng + best highlight +
 * holdings ~lãi 1 năm + disclaimer). KHÔNG khuyến nghị chuyển ngân hàng —
 * chỉ thông tin tham khảo.
 */

import { Card, DataTable, Disclaimer } from "./ui";
import { FORMAT_VND } from "./dashboard/calc";
import type { SavingsCompareData } from "./dashboard/types";

export default function SavingsCompareCard({ savings }: { savings: SavingsCompareData }) {
  // Ô "đáng chú ý" = đúng ngân hàng + đúng kỳ hạn tốt nhất (màu trung tính,
  // đậm — KHÔNG dùng xanh lá để ám chỉ "tốt").
  const isBest = (bank: string, term: string) =>
    savings.best.bank === bank && savings.best.term === term;
  return (
    <Card className="p-4" data-testid="savings-compare">
      <h2 className="mb-1 text-lg font-semibold">Lãi suất sổ tiết kiệm của bạn so thị trường</h2>
      <p className="mb-3 text-xs text-ink-subtle">
        Cập nhật {savings.updatedAt} · {savings.source}
      </p>
      {savings.holdings.length > 0 ? (
        <ul className="mb-3 space-y-1 text-sm">
          {savings.holdings.map((h) => (
            <li key={h.name} className="flex justify-between rounded-control bg-raised px-3 py-2">
              <span>{h.name}</span>
              <span className="text-right">
                {FORMAT_VND.format(h.amount)}
                <span className="ml-2 text-xs text-ink-muted">
                  ~lãi 1 năm @ {savings.best.rate}%: {FORMAT_VND.format(h.estInterest12m)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-3 text-sm text-ink-muted">
          Chưa có sổ tiết kiệm nào (class Tiền mặt/Tiết kiệm) — thêm ở trang Assets.
        </p>
      )}
      <DataTable
        caption="Lãi suất sổ tiết kiệm so thị trường"
        rowKey={(b) => b.bank}
        rows={savings.table}
        columns={[
          { key: "bank", header: "Ngân hàng", render: (b) => b.bank },
          {
            key: "term3m",
            header: "3 tháng",
            numeric: true,
            render: (b) => `${b.term3m}%`,
            cellClassName: (b) => (isBest(b.bank, "3m") ? "font-bold text-ink" : undefined),
          },
          {
            key: "term6m",
            header: "6 tháng",
            numeric: true,
            render: (b) => `${b.term6m}%`,
            cellClassName: (b) => (isBest(b.bank, "6m") ? "font-bold text-ink" : undefined),
          },
          {
            key: "term12m",
            header: "12 tháng",
            numeric: true,
            render: (b) => `${b.term12m}%`,
            cellClassName: (b) => (isBest(b.bank, "12m") ? "font-bold text-ink" : undefined),
          },
        ]}
      />
      <Disclaimer className="mt-2" data-testid="savings-disclaimer">
        {savings.disclaimer} — Chỉ thông tin tham khảo, KHÔNG phải khuyến nghị chuyển ngân hàng.
      </Disclaimer>
    </Card>
  );
}
