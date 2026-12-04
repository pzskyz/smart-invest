import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

const CONTROL =
  "w-full rounded-control border bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-subtle " +
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
  "disabled:cursor-not-allowed disabled:opacity-50";

const CONTROL_OK = "border-line-strong";
const CONTROL_ERR = "border-caution-line";

export interface FieldProps {
  /** Nhãn hiển thị — luôn gắn với control qua htmlFor. */
  label: ReactNode;
  /** id của control (dùng chung cho input và label). */
  htmlFor: string;
  /** Gợi ý dưới control. */
  hint?: ReactNode;
  /** Thông báo lỗi — hiện dưới control, dùng màu cảnh báo (không đỏ). */
  error?: ReactNode;
  /** Bắt buộc nhập — hiển thị dấu * và set required. */
  required?: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * Field — bọc label + control + gợi ý/lỗi.
 * Giữ đúng hợp đồng a11y: label gắn control, lỗi gắn qua aria-describedby
 * (control tự sinh id lỗi qua `ariaDescribedById` nếu cần).
 */
export function Field({ label, htmlFor, hint, error, required, children, className = "" }: FieldProps) {
  return (
    <div className={`space-y-1 ${className}`.trim()}>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-ink">
        {label}
        {required ? (
          <span className="ml-0.5 text-ink-muted" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      {children}
      {hint ? (
        <p id={`${htmlFor}-hint`} className="text-xs text-ink-subtle">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-xs text-caution">
          Lỗi: {error}
        </p>
      ) : null}
    </div>
  );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  /** id của phần gợi ý/lỗi để gắn aria-describedby. */
  describedBy?: string;
}

/** Ô nhập chuẩn — dùng kèm `Field` để có nhãn + gợi ý + lỗi. */
export function Input({ invalid, describedBy, className = "", ...rest }: InputProps) {
  return (
    <input
      {...rest}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      className={`${CONTROL} ${invalid ? CONTROL_ERR : CONTROL_OK} ${className}`.trim()}
    />
  );
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
  describedBy?: string;
}

/** Ô chọn chuẩn — dùng kèm `Field`. */
export function Select({ invalid, describedBy, className = "", children, ...rest }: SelectProps) {
  return (
    <select
      {...rest}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      className={`${CONTROL} ${invalid ? CONTROL_ERR : CONTROL_OK} ${className}`.trim()}
    >
      {children}
    </select>
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
  describedBy?: string;
}

/** Ô nhập nhiều dòng chuẩn — dùng kèm `Field`. */
export function Textarea({ invalid, describedBy, className = "", ...rest }: TextareaProps) {
  return (
    <textarea
      {...rest}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      className={`${CONTROL} ${invalid ? CONTROL_ERR : CONTROL_OK} ${className}`.trim()}
    />
  );
}

/** Sinh id ổn định cho control kèm Field. */
export function useFieldId(prefix = "f"): string {
  return `${prefix}-${useId()}`;
}
