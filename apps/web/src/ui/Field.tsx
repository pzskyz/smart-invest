import {
  cloneElement,
  isValidElement,
  useId,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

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
  /** Control (Input/Select/Textarea) — Field tự gắn aria-describedby + aria-invalid. */
  children: ReactNode;
  className?: string;
}

/**
 * Field — bọc label + control + gợi ý/lỗi.
 *
 * Tự gắn vào control: `aria-describedby` (trỏ tới gợi ý và/hoặc lỗi),
 * `aria-invalid` và `required` — để không phải lặp lại ở mọi nơi.
 */
export function Field({ label, htmlFor, hint, error, required, children, className = "" }: FieldProps) {
  const hintId = `${htmlFor}-hint`;
  const errorId = `${htmlFor}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;

  // Gắn thuộc tính a11y vào control duy nhất bên trong Field.
  const control =
    isValidElement(children) && describedBy
      ? cloneElement(children as ReactElement<Record<string, unknown>>, {
          "aria-describedby": describedBy,
          ...(error ? { "aria-invalid": true } : {}),
          ...(required ? { required: true } : {}),
        })
      : children;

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
      {control}
      {hint ? (
        <p id={hintId} className="text-xs text-ink-subtle">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-xs text-caution">
          Lỗi: {error}
        </p>
      ) : null}
    </div>
  );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

/**
 * Các kiểu control KHÔNG phải ô nhập chữ — trình duyệt tự vẽ (checkbox, radio,
 * range). Không được áp viền/nền/padding của ô nhập và không chiếm hết bề rộng.
 */
const NON_TEXT_TYPES = new Set(["checkbox", "radio", "range"]);

/** Ô nhập chuẩn — dùng kèm `Field` để có nhãn + gợi ý + lỗi. */
export function Input({ invalid, className = "", type, ...rest }: InputProps) {
  if (type && NON_TEXT_TYPES.has(type)) {
    return <input {...rest} type={type} className={`accent-accent ${className}`.trim()} />;
  }
  return (
    <input
      {...rest}
      type={type}
      aria-invalid={invalid || undefined}
      className={`${CONTROL} ${invalid ? CONTROL_ERR : CONTROL_OK} ${className}`.trim()}
    />
  );
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
}

/** Ô chọn chuẩn — dùng kèm `Field`. */
export function Select({ invalid, className = "", children, ...rest }: SelectProps) {
  return (
    <select
      {...rest}
      aria-invalid={invalid || undefined}
      className={`${CONTROL} ${invalid ? CONTROL_ERR : CONTROL_OK} ${className}`.trim()}
    >
      {children}
    </select>
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

/** Ô nhập nhiều dòng chuẩn — dùng kèm `Field`. */
export function Textarea({ invalid, className = "", ...rest }: TextareaProps) {
  return (
    <textarea
      {...rest}
      aria-invalid={invalid || undefined}
      className={`${CONTROL} ${invalid ? CONTROL_ERR : CONTROL_OK} ${className}`.trim()}
    />
  );
}

/** Sinh id ổn định cho control kèm Field. */
export function useFieldId(prefix = "f"): string {
  return `${prefix}-${useId()}`;
}
