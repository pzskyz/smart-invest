import { useId, type ReactNode } from "react";

export interface SectionProps {
  /** Tiêu đề nhóm — hiển thị bằng h2 (trang đã có h1 ở PageHeader). */
  title: ReactNode;
  /** Mô tả ngắn dưới tiêu đề. */
  description?: ReactNode;
  /** Nút/thao tác bên phải tiêu đề. */
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
}

/**
 * Section — nhóm nội dung có tiêu đề, dùng để phân cấp trang dài.
 * Tiêu đề gắn id và `aria-labelledby` để trình đọc màn hình định vị đúng khối.
 */
export function Section({ title, description, actions, children, className = "" }: SectionProps) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={`space-y-3 ${className}`.trim()}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id={id} className="text-lg font-semibold text-ink">
            {title}
          </h2>
          {description ? <p className="mt-1 text-sm text-ink-muted">{description}</p> : null}
        </div>
        {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}
