export interface SkeletonProps {
  className?: string;
}

/**
 * Skeleton — khối xám nhấp nháy chờ dữ liệu.
 * Luôn có `aria-hidden` — trạng thái tải được thông báo riêng bằng role="status".
 */
export function Skeleton({ className = "" }: SkeletonProps) {
  return <div aria-hidden="true" className={`animate-pulse rounded bg-raised ${className}`.trim()} />;
}
