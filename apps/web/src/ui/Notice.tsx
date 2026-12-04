import type { ReactNode } from "react";

export type NoticeTone = "info" | "caution";

export interface NoticeProps {
  tone?: NoticeTone;
  /** Tiêu đề ngắn (tuỳ chọn). */
  title?: ReactNode;
  children: ReactNode;
  className?: string;
  /**
   * Thông báo LỖI — dùng role="alert" để trình đọc màn hình đọc ngay.
   * Mặc định role="note" (thông báo thường, không cần giành tiếng).
   */
  role?: "note" | "alert";
}

const TONE: Record<NoticeTone, { box: string; icon: string }> = {
  info: { box: "border-line bg-raised/60", icon: "ℹ" },
  caution: { box: "border-caution-line bg-caution-panel", icon: "⚠" },
};

/**
 * Notice — hộp thông báo trong trang.
 * CHỈ có 2 sắc thái: info và caution (amber). Không có sắc thái đỏ/xanh
 * để ám chỉ tốt/xấu — nội dung trung tính.
 */
export function Notice({ tone = "info", title, children, className = "", role = "note" }: NoticeProps) {
  const t = TONE[tone];
  return (
    <div role={role} className={`rounded-panel border px-3 py-2 text-sm ${t.box} ${className}`.trim()}>
      <span aria-hidden="true" className="mr-2">
        {t.icon}
      </span>
      {title ? <span className="mr-1 font-medium text-ink">{title}</span> : null}
      <span className="text-ink-muted">{children}</span>
    </div>
  );
}
