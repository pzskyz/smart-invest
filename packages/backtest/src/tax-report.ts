/**
 * B3-N21 — H1 (phần 1): Engine FIFO lãi/lỗ + báo cáo thuế theo năm (N4/Bộ H).
 *
 * Input mảng giao dịch của 1 tài sản CK `{type, qty, price, fee, date}` →
 * output theo NĂM BÁN:
 *   - realizedPnl: FIFO — sell khớp buy lots cũ nhất trước (đa lô + sang năm);
 *   - sellProceeds = SUM(qty×price) các sell trong năm → tax0_1 = proceeds × 0.001
 *     (GTGD 0,1% — để đối chiếu sao kê CTCK, KHÔNG phải kê khai lại);
 *   - dividends: SUM dividend trong năm (qty null/0 → amount = price;
 *     qty set → qty×price);
 *   - fees: SUM fee MỌI transaction trong năm.
 *
 * Precision: giữ thập phân như DB (numeric 24/4) — làm tròn tiền là việc UI.
 * Disclaimer bắt buộc ở route: "KHÔNG thay thế quyết toán thuế chính thức".
 */

export interface TaxTx {
  type: string; // buy | sell | dividend | fee | withdraw | deposit | ...
  qty: string | number | null;
  price: string | number | null;
  fee: string | number | null;
  date: string; // YYYY-MM-DD hoặc ISO
}

export interface YearTaxRow {
  year: number;
  /** Lãi/lỗ thực hiện FIFO trong năm (sellProceeds − costBasis của các lot khớp) */
  realizedPnl: number;
  /** Tổng giá trị bán trong năm (qty×price các sell) */
  sellProceeds: number;
  /** Thuế GTGD 0,1% × sellProceeds (đối chiếu sao kê CTCK) */
  tax0_1: number;
  /** Tổng cổ tức tiền trong năm */
  dividends: number;
  /** Tổng fee mọi transaction trong năm */
  fees: number;
}

export interface TaxReportResult {
  years: YearTaxRow[];
  /** Số lô buy chưa khớp (đang giữ) — debug/info */
  openLots: number;
}

const TAX_RATE = 0.001;

function yearOf(date: string): number {
  return Number(date.slice(0, 4));
}

function num(v: string | number | null | undefined): number {
  if (v === null || v === undefined) return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Chạy engine FIFO trên mảng giao dịch của 1 tài sản → báo cáo theo năm bán.
 * Sort theo date tăng dần trước khi khớp (đảm bảo FIFO toàn lịch sử).
 */
export function computeTaxReport(txs: TaxTx[]): TaxReportResult {
  const sorted = [...txs].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  // Buy lots chưa khớp: {qty còn lại, price, year}
  interface Lot {
    qty: number;
    price: number;
  }
  const lots: Lot[] = [];

  // Tích lũy theo năm bán
  interface Acc {
    realizedPnl: number;
    sellProceeds: number;
    dividends: number;
    fees: number;
  }
  const acc = new Map<number, Acc>();
  const accFor = (year: number): Acc => {
    let a = acc.get(year);
    if (!a) {
      a = { realizedPnl: 0, sellProceeds: 0, dividends: 0, fees: 0 };
      acc.set(year, a);
    }
    return a;
  };

  let openLots = 0;

  for (const tx of sorted) {
    const year = yearOf(tx.date);
    const a = accFor(year);
    const qty = num(tx.qty);
    const price = num(tx.price);
    const fee = num(tx.fee);

    // fee MỌI transaction tính vào fees năm hiện tại
    a.fees += fee;

    if (tx.type === "buy") {
      if (qty > 0) lots.push({ qty, price });
    } else if (tx.type === "sell") {
      const proceeds = qty * price;
      a.sellProceeds += proceeds;

      // FIFO khớp buy lots cũ nhất trước
      let remaining = qty;
      let costBasis = 0;
      while (remaining > 0 && lots.length > 0) {
        const lot = lots[0];
        const matched = Math.min(lot.qty, remaining);
        costBasis += matched * lot.price;
        lot.qty -= matched;
        remaining -= matched;
        if (lot.qty <= 0) lots.shift();
      }
      // Sell nhiều hơn buy (short/vendre trần) — phần thừa cost 0 (ghi chú README)
      a.realizedPnl += proceeds - costBasis;
    } else if (tx.type === "dividend") {
      // 2 cách ghi: qty null/0 → amount = price; qty set → qty×price
      a.dividends += qty > 0 ? qty * price : price;
    }
    // Các type khác (deposit/withdraw/revaluation/interest...) — chỉ fee tính
  }

  openLots = lots.length;

  const years: YearTaxRow[] = Array.from(acc.entries())
    .map(([year, a]) => ({
      year,
      realizedPnl: a.realizedPnl,
      sellProceeds: a.sellProceeds,
      tax0_1: a.sellProceeds * TAX_RATE,
      dividends: a.dividends,
      fees: a.fees,
    }))
    .sort((x, y) => x.year - y.year);

  return { years, openLots };
}
