import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "./Button";

export interface ModalProps {
  /** Đang mở hay không — đóng thì không render gì. */
  open: boolean;
  /** Tiêu đề hộp thoại (h2, gắn aria-labelledby). */
  title: ReactNode;
  /** Gọi khi bấm Đóng, bấm nền mờ, hoặc phím Escape. */
  onClose: () => void;
  children: ReactNode;
  /** Nút ở chân hộp thoại (tuỳ chọn). */
  footer?: ReactNode;
  className?: string;
}

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * Modal — hộp thoại chuẩn (không dùng thư viện ngoài).
 *
 * - `role="dialog"` + `aria-modal` + tiêu đề gắn `aria-labelledby`.
 * - Mở: đưa focus vào control đầu tiên; Đóng: trả focus về phần tử đang đứng trước đó.
 * - Giữ focus bên trong khi bấm Tab; Escape hoặc bấm nền mờ → đóng.
 */
export function Modal({ open, title, onClose, children, footer, className = "" }: ModalProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const focusables = () => Array.from(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    focusables()[0]?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const list = focusables();
      if (list.length === 0) return;
      const first = list[0]!;
      const last = list[list.length - 1]!;
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !panelRef.current?.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-canvas/80 p-4 sm:items-center"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`w-full max-w-lg rounded-panel border border-line-strong bg-panel p-4 shadow-lg ${className}`.trim()}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-lg font-semibold text-ink">
            {title}
          </h2>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Đóng">
            ✕
          </Button>
        </div>
        {children}
        {footer ? <div className="mt-4 flex flex-wrap justify-end gap-2">{footer}</div> : null}
      </div>
    </div>
  );
}
