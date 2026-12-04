import type { ReactNode } from "react";

export interface DataTableColumn<T> {
  /** Khoá duy nhất trong hàng. */
  key: string;
  /** Tiêu đề cột. */
  header: ReactNode;
  /** Cột số — căn phải + tabular-nums. */
  numeric?: boolean;
  /** Nội dung ô. */
  render: (row: T, index: number) => ReactNode;
  /** Bề rộng cột (vd "w-32"). */
  className?: string;
  /** Lớp CSS thêm cho Ô của hàng này (vd đậm hơn để nhấn mạnh). */
  cellClassName?: (row: T, index: number) => string | undefined;
}

export interface DataTableProps<T> {
  caption?: ReactNode;
  columns: readonly DataTableColumn<T>[];
  rows: readonly T[];
  /** Khoá dòng — dùng cho React key và test. */
  rowKey: (row: T, index: number) => string;
  /** Nội dung khi không có dòng nào. */
  empty?: ReactNode;
  className?: string;
}

/**
 * DataTable — bảng dữ liệu dùng chung.
 * • Bảng cuộn NGANG trong khung riêng (không làm tràn ngang cả trang).
 * • Cột số căn phải + tabular-nums để dễ so sánh theo chiều dọc.
 */
export function DataTable<T>({ caption, columns, rows, rowKey, empty, className = "" }: DataTableProps<T>) {
  return (
    <div className={`overflow-x-auto rounded-panel border border-line ${className}`.trim()}>
      <table className="w-full min-w-max border-collapse text-sm">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead>
          <tr className="border-b border-line bg-raised/60">
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={`px-3 py-2 text-xs font-semibold uppercase tracking-wide text-ink-muted ${
                  c.numeric ? "text-right" : "text-left"
                } ${c.className ?? ""}`.trim()}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-3 py-6 text-center text-sm text-ink-muted">
                {empty ?? "Không có dữ liệu."}
              </td>
            </tr>
          ) : (
            rows.map((row, i) => (
              <tr key={rowKey(row, i)} className="border-b border-line last:border-0">
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={`px-3 py-2 text-ink ${c.numeric ? "text-right tabular-nums" : "text-left"} ${
                      c.className ?? ""
                    } ${c.cellClassName?.(row, i) ?? ""}`.trim()}
                  >
                    {c.render(row, i)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
