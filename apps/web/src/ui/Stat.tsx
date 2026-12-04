import type { ReactNode } from "react";

export interface StatProps {
  /** Nhãn của số liệu. */
  label: ReactNode;
  /** Giá trị chính — hiển thị tabular-nums để các hàng số thẳng cột. */
  value: ReactNode;
  /** Ghi chú nhỏ dưới giá trị. */
  hint?: ReactNode;
  /**
   * Thay đổi so với kỳ trước. TUYỆT ĐỐI không dùng màu đỏ/xanh để ám chỉ
   * tăng/giảm — chỉ dùng mũi tên + dấu, màu luôn trung tính.
   */
  delta?: { direction: "up" | "down" | "flat"; label: ReactNode };
  className?: string;
}

const ARROW = { up: "▲", down: "▼", flat: "■" } as const;

/**
 * Stat — thẻ số liệu. Màu trung tính; hướng thay đổi thể hiện bằng mũi tên.
 */
export function Stat({ label, value, hint, delta, className = "" }: StatProps) {
  return (
    <div className={`rounded-panel border border-line bg-panel p-4 ${className}`.trim()}>
      <div className="text-sm text-ink-muted">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums text-ink">{value}</div>
      {delta ? (
        <div className="mt-1 text-sm text-ink-muted">
          <span aria-hidden="true">{ARROW[delta.direction]} </span>
          <span>{delta.label}</span>
        </div>
      ) : null}
      {hint ? <div className="mt-1 text-xs text-ink-subtle">{hint}</div> : null}
    </div>
  );
}
