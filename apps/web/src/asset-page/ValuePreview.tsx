import { FORMAT_NUM, FORMAT_VND } from "./format";

export interface ValuePreviewProps {
  qty: string;
  price: string;
  currency: string;
  /** Nhãn phía trước (mặc định "Giá trị"). */
  label?: string;
}

/** Số tiền theo tiền tệ của khoản: VND → "50.000.000 ₫", khác → "1.000 USD". */
export function formatMoney(value: number, currency: string): string {
  if (currency === "VND") return FORMAT_VND.format(value);
  return `${FORMAT_NUM.format(value)} ${currency}`.trim();
}

/**
 * ValuePreview — "Số lượng × đơn giá = Giá trị" ngay khi gõ (si-assets-2, D4).
 *
 * Chỉ là xem trước tại chỗ (không gọi API). Công thức GIỐNG hệt cách định giá:
 * giá trị = số lượng × đơn giá (phí giao dịch không cộng vào giá trị).
 */
export default function ValuePreview({ qty, price, currency, label = "Giá trị" }: ValuePreviewProps) {
  const q = Number(qty);
  const p = Number(price);
  const valid = qty.trim() !== "" && price.trim() !== "" && Number.isFinite(q) && Number.isFinite(p) && q > 0 && p > 0;
  if (!valid) {
    return (
      <p className="text-xs text-ink-subtle" data-testid="value-preview">
        {label} = số lượng × đơn giá — nhập đủ hai ô để xem.
      </p>
    );
  }
  return (
    <p className="text-sm text-ink" data-testid="value-preview">
      {label} = {FORMAT_NUM.format(q)} × {FORMAT_NUM.format(p)} ={" "}
      <span className="font-semibold">{formatMoney(q * p, currency)}</span>
    </p>
  );
}
