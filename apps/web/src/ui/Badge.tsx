import type { ReactNode } from "react";

export type BadgeTone = "neutral" | "accent" | "caution" | "outline";

export interface BadgeProps {
  children: ReactNode;
  /** Sắc thái hiển thị. Mặc định trung tính — không ám chỉ tốt/xấu. */
  tone?: BadgeTone;
  className?: string;
}

const TONE: Record<BadgeTone, string> = {
  neutral: "bg-raised text-ink-muted",
  accent: "bg-accent-strong/20 text-accent",
  caution: "bg-caution-panel text-caution",
  outline: "border border-line-strong text-ink-muted",
};

/**
 * Badge — nhãn nhỏ đặt cạnh tiêu đề/trạng thái.
 * Không có tone "thành công/thất bại" — màu luôn trung tính hoặc cảnh báo.
 */
export function Badge({ children, tone = "neutral", className = "" }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${TONE[tone]} ${className}`.trim()}
    >
      {children}
    </span>
  );
}
