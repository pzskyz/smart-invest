import type { ReactNode } from "react";

export interface DisclaimerProps {
  children: ReactNode;
  className?: string;
}

/**
 * Disclaimer — ghi chú pháp lý cuối trang.
 * Luôn hiển thị đầy đủ, KHÔNG được gập/ẩn sau tab hay accordion.
 */
export function Disclaimer({ children, className = "" }: DisclaimerProps) {
  return (
    <p
      role="note"
      className={`rounded-panel border border-line bg-raised/40 px-3 py-2 text-xs text-ink-muted ${className}`.trim()}
    >
      <span aria-hidden="true" className="mr-1.5">
        ⚠
      </span>
      {children}
    </p>
  );
}
