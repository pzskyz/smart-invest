

export const TRANSACTION_TYPES: Record<string, string> = {
  buy: "Mua",
  sell: "Bán",
  deposit: "Nạp",
  withdraw: "Rút",
  interest: "Lãi",
  dividend: "Cổ tức",
  rental_income: "Thuê",
  revaluation: "Định giá lại",
  fee: "Phí",
  other: "Khác",
  escrow: "Vốn góp",
};

export const FORMAT_VND = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

export const FORMAT_NUM = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });

// ── Multi-currency & cashflow support (sếp feature: 2026-10) ─────────────────
export const CURRENCY_OPTIONS = [
  { code: "VND", label: "VND ₫", suffix: "₫" },
  { code: "USD", label: "USD $", suffix: "$" },
  { code: "SJC", label: "SJC (vàng)", suffix: "đ/pg" },
  { code: "Khác", label: "Khác...", suffix: "" },
] as const;

// Asset class → mặc định currency + valuationMode khi tạo mới (sếp chọn auto-suggest)
// mode = 'auto' → có symbol lấy giá thị trường; 'cashflow' → dòng tiền định kỳ (IRR);
// undefined → manual (thủ công).
export const CLASS_DEFAULTS: Record<string, { currency: string; mode: "auto" | "cashflow" | undefined }> = {
  securities: { currency: "VND", mode: "auto" },
  crypto: { currency: "USD", mode: "auto" },
  gold: { currency: "SJC", mode: "auto" },
  cash: { currency: "VND", mode: undefined },
  insurance: { currency: "VND", mode: undefined },
  debt: { currency: "VND", mode: undefined },
  real_estate: { currency: "VND", mode: "cashflow" },
  loan_receivable: { currency: "VND", mode: "cashflow" },
  vehicle: { currency: "VND", mode: "cashflow" },
  other: { currency: "VND", mode: "cashflow" },
};

export function currencySuffix(currency: string): string {
  return CURRENCY_OPTIONS.find((c) => c.code === currency)?.suffix ?? "";
}

// Rút gọn số tiền theo currency:
// VND → "2,5 tr ₫" / "1,5 tỷ ₫"; USD → "$2.5k" / "$1.2M" / "$1.5B";
// SJC → hiển thị raw "X chỉ Y trăm" (đơn vị VND/lượng chỉ); Khác → raw + unit.
export function formatCompact(val: number, currency: string, unit?: string | null): string {
  const abs = Math.abs(val);
  if (currency === "USD") {
    if (abs >= 1_000_000_000) return `$${FORMAT_NUM.format(val / 1_000_000_000)}B`;
    if (abs >= 1_000_000) return `$${FORMAT_NUM.format(val / 1_000_000)}M`;
    if (abs >= 1_000) return `$${FORMAT_NUM.format(val / 1_000)}k`;
    return `$${FORMAT_NUM.format(val)}`;
  }
  if (currency === "SJC") {
    // Vàng: hiển thị giá trị VND nguyên + đ/lượng/pg để trung tính (dashboard sẽ convert sau)
    return `${FORMAT_NUM.format(val)} đ/pg${unit ? ` (${unit})` : ""}`;
  }
  if (currency === "VND") {
    if (abs >= 1_000_000_000) return `${FORMAT_NUM.format(val / 1_000_000_000)} tỷ ₫`;
    if (abs >= 1_000_000) return `${FORMAT_NUM.format(val / 1_000_000)} tr ₫`;
    if (abs >= 1_000) return `${FORMAT_NUM.format(val / 1_000)}k ₫`;
    return FORMAT_VND.format(val);
  }
  // Khác: hiển thị raw + đơn vị
  return `${FORMAT_NUM.format(val)} ${unit ?? currencySuffix(currency)}`.trim();
}

// Format số lượng: bỏ số 0 lẻ, ví dụ "2500000.00000000" → "2.500.000"
export function formatQty(raw: string | null): string {
  if (!raw) return "";
  const n = Number(raw);
  if (!Number.isFinite(n)) return raw;
  return FORMAT_NUM.format(n);
}

// Format đơn giá: có thể là VND hoặc số thập phân, ví dụ "25.5" → "25,5"
export function formatPrice(raw: string | null): string {
  if (!raw) return "";
  const n = Number(raw);
  if (!Number.isFinite(n)) return raw;
  return FORMAT_NUM.format(n);
}
