import { useEffect, useState } from "react";
import { FORMAT_NUM } from "./format";
import { Input } from "../ui";

// Ô input có format số khi rời ô (onBlur) — gõ thoải mái, lưu raw
// Hỗ trợ cả số thập phân nhỏ (0.09 BTC) và số lớn (2.500.000 VND)
export function NumberInput({
  value,
  onChange,
  placeholder,
  className,
  ariaLabel,
  id,
}: {
  value: string;
  onChange: (raw: string) => void;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
  /** id để Field gắn label (htmlFor). */
  id?: string;
}) {
  // display: hiện có dấu phân cách khi không focus, raw khi đang focus
  const [focused, setFocused] = useState(false);
  const [display, setDisplay] = useState(() => {
    const n = Number(value);
    return value && Number.isFinite(n) ? FORMAT_NUM.format(n) : value;
  });

  useEffect(() => {
    const n = Number(value);
    if (!focused) {
      setDisplay(value && Number.isFinite(n) ? FORMAT_NUM.format(n) : value);
    }
  }, [value, focused]);

  return (
    <Input
      id={id}
      className={className}
      placeholder={placeholder}
      value={display}
      aria-label={ariaLabel}
      onFocus={() => {
        setFocused(true);
        const n = Number(value);
        setDisplay(value && Number.isFinite(n) ? String(n) : value);
      }}
      onChange={(e) => {
        // Khi đang focus: hiển thị nguyên값 người dùng gõ, chỉ giữ ký tự hợp lệ
        const raw = e.target.value.replace(/[^\d.,]/g, "");
        setDisplay(raw);
        // value đã là raw (dấu chấm = thập phân vì đang ở mode focus)
        // Người dùng gõ dấu phẩy → đổi thành chấm cho backend
        onChange(raw.replace(/,/g, "."));
      }}
      onBlur={() => {
        setFocused(false);
        const n = Number(value);
        setDisplay(value && Number.isFinite(n) ? FORMAT_NUM.format(n) : value);
      }}
    />
  );
}
