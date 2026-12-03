/**
 * B3-N37 — H2: card so lãi suất sổ tiết kiệm (bảng + best highlight +
 * holdings ~lãi 1 năm + disclaimer). KHÔNG khuyến nghị chuyển ngân hàng —
 * chỉ thông tin tham khảo.
 */

import { FORMAT_VND } from "./dashboard/calc";

export interface SavingsCompareData {
  holdings: Array<{ name: string; amount: number; estInterest12m: number }>;
  best: { bank: string; term: string; rate: number };
  table: Array<{ bank: string; term3m: number; term6m: number; term12m: number }>;
  updatedAt: string;
  source: string;
  disclaimer: string;
}

export default function SavingsCompareCard({ savings }: { savings: SavingsCompareData }) {
  return (
    <div className="rounded-lg bg-slate-900 p-4" data-testid="savings-compare">
    <h2 className="mb-1 text-lg font-semibold">
      Lãi suất sổ tiết kiệm của bạn so thị trường
    </h2>
    <p className="mb-3 text-xs text-slate-500">
      Cập nhật {savings.updatedAt} · {savings.source}
    </p>
    {savings.holdings.length > 0 ? (
      <ul className="mb-3 space-y-1 text-sm">
        {savings.holdings.map((h) => (
          <li key={h.name} className="flex justify-between rounded bg-slate-800 px-3 py-2">
            <span>{h.name}</span>
            <span className="text-right">
              {FORMAT_VND.format(h.amount)}
              <span className="ml-2 text-xs text-slate-400">
                ~lãi 1 năm @ {savings.best.rate}%: {FORMAT_VND.format(h.estInterest12m)}
              </span>
            </span>
          </li>
        ))}
      </ul>
    ) : (
      <p className="mb-3 text-sm text-slate-500">
        Chưa có sổ tiết kiệm nào (class Tiền mặt/Tiết kiệm) — thêm ở trang Assets.
      </p>
    )}
    <table className="w-full text-sm">
      <thead className="text-left text-slate-400">
        <tr>
          <th className="pb-2">Ngân hàng</th>
          <th className="pb-2 text-right">3 tháng</th>
          <th className="pb-2 text-right">6 tháng</th>
          <th className="pb-2 text-right">12 tháng</th>
        </tr>
      </thead>
      <tbody>
        {savings.table.map((b) => (
          <tr key={b.bank} className="border-t border-slate-800">
            <td className="py-1">{b.bank}</td>
            <td
              className={`py-1 text-right ${
                savings.best.bank === b.bank && savings.best.term === "3m"
                  ? "font-bold text-emerald-300"
                  : ""
              }`}
            >
              {b.term3m}%
            </td>
            <td
              className={`py-1 text-right ${
                savings.best.bank === b.bank && savings.best.term === "6m"
                  ? "font-bold text-emerald-300"
                  : ""
              }`}
            >
              {b.term6m}%
            </td>
            <td
              className={`py-1 text-right ${
                savings.best.bank === b.bank && savings.best.term === "12m"
                  ? "font-bold text-emerald-300"
                  : ""
              }`}
            >
              {b.term12m}%
            </td>
          </tr>
        ))}
      </tbody>
    </table>
    <p className="mt-2 text-xs text-amber-500" data-testid="savings-disclaimer">
      ⚠️ {savings.disclaimer} — Chỉ thông tin tham khảo, KHÔNG phải khuyến nghị chuyển
      ngân hàng.
    </p>
  </div>
  );
}
