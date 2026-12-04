import type { ReactNode } from "react";

export interface PageHeaderProps {
  /** Tiêu đề trang — h1. */
  title: ReactNode;
  /** Mô tả ngắn dưới tiêu đề. */
  description?: ReactNode;
  /** Thao tác bên phải (nút chính, bộ lọc…). */
  actions?: ReactNode;
  /** Breadcrumb / ngữ cảnh phía trên tiêu đề. */
  eyebrow?: ReactNode;
}

/**
 * PageHeader — đầu trang chuẩn: eyebrow (tuỳ chọn), h1, mô tả, thao tác.
 * Mỗi trang chỉ có MỘT h1 — nằm ở đây.
 */
export function PageHeader({ title, description, actions, eyebrow }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        {eyebrow ? <div className="mb-1 text-xs uppercase tracking-wide text-ink-subtle">{eyebrow}</div> : null}
        <h1 className="text-2xl font-bold text-ink">{title}</h1>
        {description ? <p className="mt-1 text-sm text-ink-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
