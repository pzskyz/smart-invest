import type { ButtonHTMLAttributes, AnchorHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost";
export type ButtonSize = "sm" | "md";

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-accent-solid text-on-accent hover:bg-accent-solid-hover disabled:hover:bg-accent-solid",
  secondary: "border border-line-strong bg-raised text-ink hover:bg-raised-hover",
  ghost: "text-ink-muted hover:bg-raised hover:text-ink",
};

const SIZE: Record<ButtonSize, string> = {
  sm: "px-2 py-1 text-xs",
  md: "px-3 py-1.5 text-sm",
};

const BASE =
  "inline-flex items-center justify-center gap-1.5 rounded-control font-medium transition-colors " +
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
  "disabled:cursor-not-allowed disabled:opacity-50";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children?: ReactNode;
}

/**
 * Button — nút hành động. Mặc định `type="button"` để không vô tình gửi form.
 */
export function Button({ variant = "secondary", size = "md", className = "", type = "button", children, ...rest }: ButtonProps) {
  return (
    <button {...rest} type={type} className={`${BASE} ${VARIANT[variant]} ${SIZE[size]} ${className}`.trim()}>
      {children}
    </button>
  );
}

export interface LinkButtonProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children?: ReactNode;
}

/**
 * LinkButton — liên kết trông như nút (điều hướng nội bộ, mở tab…).
 * Dùng khi điều hướng; dùng `Button` khi thao tác.
 */
export function LinkButton({ variant = "secondary", size = "md", className = "", children, ...rest }: LinkButtonProps) {
  return (
    <a {...rest} className={`${BASE} ${VARIANT[variant]} ${SIZE[size]} ${className}`.trim()}>
      {children}
    </a>
  );
}
