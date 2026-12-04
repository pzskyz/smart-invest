import { Card, Disclaimer } from "../ui";

export interface TaxItemRow {
  itemId: number;
  itemName: string;
  sellProceeds: number;
  tax0_1: number;
  dividends: number;
  fees: number;
  realizedPnl: number;
  /** Chỉ có ở dòng tổng "Tất cả các năm" — năm gốc của byItem */
  year?: number;
}

export interface TaxYearRow {
  year: number;
  sellProceeds: number;
  tax0_1: number;
  dividends: number;
  fees: number;
  realizedPnl: number;
  byItem: TaxItemRow[];
}

export interface TaxReportResponse {
  years: TaxYearRow[];
  disclaimer: string;
}

const FORMAT_VND = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

export interface TaxTablesProps {
  /** Năm đang chọn (0 = tất cả các năm). */
  selected: TaxYearRow;
  /** Nhãn năm hiển thị trên bảng tổng. */
  yearLabel: string;
  /** Disclaimer từ response (không hardcode). */
  disclaimer: string;
}

/**
 * TaxTables — bảng tổng theo năm + chi tiết theo tài sản (tách từ
 * TaxPage.tsx ở si-ui-4 để file gọn).
 *
 * Lãi/lỗ FIFO: số âm = token caution, số dương = màu trung tính — KHÔNG
 * dùng đỏ/xanh lá để ám chỉ tốt-xấu (ký hiệu − nói sẵn chiều).
 */
export default function TaxTables({ selected, yearLabel, disclaimer }: TaxTablesProps) {
  return (
    <>
      {/* Bảng tổng theo năm */}
      <Card className="p-4">
        <h2 className="mb-3 text-lg font-semibold">{yearLabel}</h2>
        <table className="w-full text-sm" data-testid="tax-table">
          <thead className="text-left text-ink-muted">
            <tr>
              <th className="py-2">Chỉ tiêu</th>
              <th className="py-2 text-right">Giá trị</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-line">
              <td className="py-2">Giá trị bán</td>
              <td className="py-2 text-right tabular-nums">{FORMAT_VND.format(selected.sellProceeds)}</td>
            </tr>
            <tr className="border-t border-line">
              <td className="py-2">Thuế GTGD 0,1%</td>
              <td className="py-2 text-right tabular-nums">{FORMAT_VND.format(selected.tax0_1)}</td>
            </tr>
            <tr className="border-t border-line">
              <td className="py-2">Cổ tức</td>
              <td className="py-2 text-right tabular-nums">{FORMAT_VND.format(selected.dividends)}</td>
            </tr>
            <tr className="border-t border-line">
              <td className="py-2">Phí</td>
              <td className="py-2 text-right tabular-nums">{FORMAT_VND.format(selected.fees)}</td>
            </tr>
            <tr className="border-t border-line">
              <td className="py-2 font-medium">Lãi/lỗ FIFO (tham khảo)</td>
              <td
                className={`py-2 text-right font-medium tabular-nums ${
                  selected.realizedPnl >= 0 ? "text-ink" : "text-caution"
                }`}
              >
                {FORMAT_VND.format(selected.realizedPnl)}
              </td>
            </tr>
          </tbody>
        </table>
      </Card>

      {/* Expand byItem */}
      {selected.byItem.length > 0 ? (
        <Card className="p-4">
          <h3 className="mb-3 text-sm font-semibold text-ink">Chi tiết theo tài sản</h3>
          <table className="w-full text-sm" data-testid="tax-byitem">
            <thead className="text-left text-ink-muted">
              <tr>
                <th className="py-2">Tài sản</th>
                <th className="py-2 text-right">Giá trị bán</th>
                <th className="py-2 text-right">Thuế 0,1%</th>
                <th className="py-2 text-right">Cổ tức</th>
                <th className="py-2 text-right">Phí</th>
                <th className="py-2 text-right">Lãi/lỗ</th>
              </tr>
            </thead>
            <tbody>
              {selected.byItem.map((it) => (
                <tr key={`${it.itemId}-${it.itemName}`} className="border-t border-line">
                  <td className="py-2">{it.itemName}</td>
                  <td className="py-2 text-right tabular-nums">{FORMAT_VND.format(it.sellProceeds)}</td>
                  <td className="py-2 text-right tabular-nums">{FORMAT_VND.format(it.tax0_1)}</td>
                  <td className="py-2 text-right tabular-nums">{FORMAT_VND.format(it.dividends)}</td>
                  <td className="py-2 text-right tabular-nums">{FORMAT_VND.format(it.fees)}</td>
                  <td
                    className={`py-2 text-right tabular-nums ${
                      it.realizedPnl >= 0 ? "text-ink" : "text-caution"
                    }`}
                  >
                    {FORMAT_VND.format(it.realizedPnl)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : null}

      {/* Disclaimer bắt buộc — render từ response, KHÔNG hardcode */}
      <Disclaimer className="text-sm" data-testid="tax-disclaimer">
        {disclaimer}
      </Disclaimer>
    </>
  );
}
