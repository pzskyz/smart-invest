import type { ReactNode } from "react";
import { Button } from "./Button";

export interface LoadStateProps {
  /** Đang tải — hiện skeleton + thông báo cho trình đọc màn hình. */
  loading?: boolean;
  /** Lỗi tải — hiện thông báo + nút thử lại. */
  error?: string | null;
  /** Nút "Thử lại" — cần cho trạng thái lỗi. */
  onRetry?: () => void;
  /** Chưa có dữ liệu — hiện hướng dẫn. */
  empty?: boolean;
  /** Nội dung khi rỗng. */
  emptyText?: ReactNode;
  /** Nút gợi ý khi rỗng (vd "Thêm tài sản"). */
  emptyAction?: ReactNode;
  /** Nhãn tải (mặc định "Đang tải…"). */
  loadingText?: string;
  children?: ReactNode;
  className?: string;
}

/**
 * LoadState — 3 trạng thái chuẩn cho mọi trang: đang tải / lỗi (có Thử lại) / rỗng.
 * Chỉ hiện 1 trạng thái tại một lần; children hiện khi có dữ liệu.
 */
export function LoadState({
  loading,
  error,
  onRetry,
  empty,
  emptyText,
  emptyAction,
  loadingText = "Đang tải…",
  children,
  className = "",
}: LoadStateProps) {
  if (loading) {
    return (
      <div role="status" aria-live="polite" className={`space-y-2 ${className}`.trim()}>
        <span className="sr-only">{loadingText}</span>
        <div aria-hidden="true" className="h-3 w-40 animate-pulse rounded bg-raised" />
        <div aria-hidden="true" className="h-3 w-64 animate-pulse rounded bg-raised" />
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="rounded-panel border border-caution-line bg-caution-panel px-3 py-2 text-sm">
        <p className="text-caution">Lỗi: {error}</p>
        {onRetry ? (
          <Button variant="secondary" size="sm" className="mt-2" onClick={onRetry}>
            Thử lại
          </Button>
        ) : null}
      </div>
    );
  }

  if (empty) {
    return (
      <div className="rounded-panel border border-line bg-panel px-3 py-6 text-center">
        <p className="text-sm text-ink-muted">{emptyText ?? "Chưa có dữ liệu."}</p>
        {emptyAction ? <div className="mt-3 flex justify-center gap-2">{emptyAction}</div> : null}
      </div>
    );
  }

  return <>{children}</>;
}
