import type { HTMLAttributes, ReactNode } from "react";

export type NoticeTone = "info" | "caution";

export interface NoticeProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  tone?: NoticeTone;
  /** Tiêu đề ngắn (tuỳ chọn). */
  title?: ReactNode;
  children: ReactNode;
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
export function Notice({ tone = "info", title, children, className = "", role = "note", ...rest }: NoticeProps) {
  const t = TONE[tone];
  return (
    <div {...rest} role={role} className={`rounded-panel border px-3 py-2 text-sm ${t.box} ${className}`.trim()}>
      <span aria-hidden="true" className="mr-2">
        {t.icon}
      </span>
      {/* Tiêu đề + nội dung là text LIỀN MẠCH trong cùng một phần tử — nên
          "Lỗi: mạng đứt" đọc được như một chuỗi (test cũ khớp theo text). */}
      <span className={tone === "caution" ? "font-medium text-ink" : "text-ink-muted"}>
        {title ? `${title} ` : null}
        {children}
      </span>
    </div>
  );
}
