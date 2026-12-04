import type { HTMLAttributes, ReactNode } from "react";

/**
 * Card — khối nội dung nền tối, viền mảnh, bo góc chuẩn.
 * Mọi trang dùng chung bề mặt này để không lệch sáng/tối.
 */
export function Card({ className = "", children, ...rest }: HTMLAttributes<HTMLDivElement> & { children?: ReactNode }) {
  return (
    <div
      {...rest}
      className={`rounded-panel border border-line bg-panel ${className}`.trim()}
    >
      {children}
    </div>
  );
}
