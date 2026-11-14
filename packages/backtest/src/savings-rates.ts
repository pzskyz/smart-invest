/**
 * B3-N37 — H2: Bảng lãi suất sổ tiết kiệm VN (tham chiếu so sánh).
 *
 * MANUAL upkeep — KHÔNG scrape tự động, KHÔNG dữ liệu trả phí: BA cập nhật
 * tay số từ trang công khai của từng ngân hàng, ghi `updatedAt` + nguồn.
 * Số có thể lỗi thời — user đối chiếu trang ngân hàng chính thức (disclaimer
 * bắt buộc hiển thị kèm bảng).
 *
 * Kỳ hạn: 3/6/12 tháng — đơn vị %/năm. Không phải khuyến nghị chuyển ngân
 * hàng; chỉ thông tin so sánh.
 */

export interface SavingsBankRates {
  bank: string;
  /** %/năm theo kỳ hạn (tham khảo) */
  term3m: number;
  term6m: number;
  term12m: number;
}

export interface SavingsBest {
  bank: string;
  /** "3m" | "6m" | "12m" */
  term: "3m" | "6m" | "12m";
  rate: number;
}

export const SAVINGS_RATES_DISCLAIMER =
  "Lãi suất tham khảo có thể lỗi thời — đối chiếu trang ngân hàng chính thức.";

export const SAVINGS_RATES_SOURCE =
  "Công khai trang ngân hàng (tham khảo) — cập nhật tay, không scrape tự động.";

/** Ngày BA nhập số gần nhất (yyyy-mm-dd) — upkeep cùng SAVINGS_RATES */
export const SAVINGS_RATES_UPDATED_AT = "2026-11-14";

/**
 * Bảng lãi suất (%/năm) — số THAM KHẢO tại updatedAt; upkeep tay khi BA
 * rà lại trang ngân hàng (ghi đè giá trị + đẩy updatedAt).
 */
export const SAVINGS_RATES: SavingsBankRates[] = [
  { bank: "Vietcombank", term3m: 3.4, term6m: 4.2, term12m: 5.0 },
  { bank: "BIDV", term3m: 3.5, term6m: 4.3, term12m: 5.1 },
  { bank: "ACB", term3m: 3.8, term6m: 4.5, term12m: 5.4 },
  { bank: "Techcombank", term3m: 3.9, term6m: 4.7, term12m: 5.6 },
  { bank: "VPBank", term3m: 4.0, term6m: 4.8, term12m: 5.8 },
  { bank: "TPBank", term3m: 3.9, term6m: 4.6, term12m: 5.7 },
];

/** Lãi cao nhất trong bảng (bank × kỳ hạn) — tie → ngân hàng đầu tiên */
export function bestSavingsRate(rates: SavingsBankRates[] = SAVINGS_RATES): SavingsBest {
  let best: SavingsBest = { bank: "", term: "3m", rate: -1 };
  for (const r of rates) {
    for (const [term, rate] of [
      ["3m", r.term3m],
      ["6m", r.term6m],
      ["12m", r.term12m],
    ] as const) {
      if (rate > best.rate) best = { bank: r.bank, term, rate };
    }
  }
  return best;
}

/** Bảng đầy đủ trả API — kèm updatedAt + nguồn + disclaimer */
export function savingsRateTable(): {
  rates: SavingsBankRates[];
  best: SavingsBest;
  updatedAt: string;
  source: string;
  disclaimer: string;
} {
  return {
    rates: SAVINGS_RATES,
    best: bestSavingsRate(),
    updatedAt: SAVINGS_RATES_UPDATED_AT,
    source: SAVINGS_RATES_SOURCE,
    disclaimer: SAVINGS_RATES_DISCLAIMER,
  };
}
