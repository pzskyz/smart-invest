import { useEffect, useMemo, useState } from "react";
import { API_BASE_URL, getAuthHeaders, getStoredUser } from "./api.js";

// ── B3-N22 — H1 phần 2: trang Thuế (dùng API B3-N21) ─────────

interface TaxItemRow {
  itemId: number;
  itemName: string;
  sellProceeds: number;
  tax0_1: number;
  dividends: number;
  fees: number;
  realizedPnl: number;
  /** Chỉ có ở dòng tổng "Tất cả các năm" — năm gốc của byItem */
  year?: number;
}

interface TaxYearRow {
  year: number;
  sellProceeds: number;
  tax0_1: number;
  dividends: number;
  fees: number;
  realizedPnl: number;
  byItem: TaxItemRow[];
}

interface TaxReportResponse {
  years: TaxYearRow[];
  disclaimer: string;
}

const FORMAT_VND = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

// ── Export CSV generator (export cho test) ───────────────────

export function taxReportToCsv(
  year: TaxYearRow | null,
  disclaimer: string,
): string {
  const esc = (s: string) => `"${s.replace(/"/g, "'")}"`;
  const lines: string[] = [];
  lines.push(`Bao cao thue — ${year ? `nam ${year.year}` : "tat ca cac nam"}`);
  lines.push(esc(disclaimer));
  lines.push("");
  lines.push(
    "Nam,Item,Gia tri ban,Thue GTGD 0,1%,Co tuc,Phi,Lai/lo FIFO",
  );
  const rowToCells = (y: number | string, name: string, r: Omit<TaxYearRow, "year" | "byItem">) =>
    [
      String(y),
      esc(name),
      r.sellProceeds.toFixed(0),
      r.tax0_1.toFixed(0),
      r.dividends.toFixed(0),
      r.fees.toFixed(0),
      r.realizedPnl.toFixed(0),
    ].join(",");
  if (year) {
    lines.push(rowToCells(year.year, "Tổng", year));
    for (const it of year.byItem) {
      lines.push(rowToCells(year.year, it.itemName, it));
    }
  }
  return lines.join("\n");
}

/** UTF-8 BOM client-side download (Excel mở tiếng Việt đúng) */
export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Component ────────────────────────────────────────────────

export default function TaxPage() {
  const [report, setReport] = useState<TaxReportResponse | null>(null);
  const [selectedYear, setSelectedYear] = useState<string>("all");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const user = getStoredUser();
    if (!user) {
      setError("Chưa đăng nhập");
      setLoading(false);
      return;
    }
    fetch(
      `${API_BASE_URL}/api/tax-report?userId=${encodeURIComponent(user.userId)}`,
      { headers: getAuthHeaders() },
    )
      .then((r) => r.json())
      .then((data: TaxReportResponse) => {
        if (!cancelled) setReport(data);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selected = useMemo(() => {
    if (!report) return null;
    if (selectedYear === "all") {
      // Gộp tất cả năm thành 1 dòng tổng
      const total: TaxYearRow = {
        year: 0,
        sellProceeds: 0,
        tax0_1: 0,
        dividends: 0,
        fees: 0,
        realizedPnl: 0,
        byItem: [],
      };
      for (const y of report.years) {
        total.sellProceeds += y.sellProceeds;
        total.tax0_1 += y.tax0_1;
        total.dividends += y.dividends;
        total.fees += y.fees;
        total.realizedPnl += y.realizedPnl;
        for (const it of y.byItem) {
          total.byItem.push({ ...it, year: y.year });
        }
      }
      return total;
    }
    return report.years.find((y) => y.year === Number(selectedYear)) ?? null;
  }, [report, selectedYear]);

  const onExport = () => {
    if (!selected || !report) return;
    const csv = taxReportToCsv(selected, report.disclaimer);
    const filename =
      selectedYear === "all"
        ? "bao-cao-thue-tat-ca-nam.csv"
        : `bao-cao-thue-${selectedYear}.csv`;
    downloadCsv(filename, csv);
  };

  const yearLabel = selected && selected.year !== 0 ? String(selected.year) : "Tất cả các năm";

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4">
      <h1 className="text-2xl font-bold">Thuế — báo cáo FIFO theo năm</h1>

      {/* Chọn năm + export */}
      <div className="flex flex-wrap items-center gap-4 rounded-lg bg-slate-900 p-4">
        <label className="flex items-center gap-2 text-sm text-slate-300">
          Năm:
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-sm text-slate-100"
            data-testid="year-select"
          >
            <option value="all">Tất cả các năm</option>
            {report?.years.map((y) => (
              <option key={y.year} value={String(y.year)}>
                {y.year}
              </option>
            ))}
          </select>
        </label>
        <button
          onClick={onExport}
          disabled={!selected}
          className="rounded bg-emerald-600 px-3 py-1.5 text-sm text-white hover:bg-emerald-700 disabled:opacity-50"
          data-testid="export-csv"
        >
          ⬇ Xuất CSV
        </button>
      </div>

      {loading && <p className="text-sm text-slate-400">Đang tải…</p>}
      {error && (
        <p className="rounded bg-rose-900/40 px-3 py-2 text-rose-300">Lỗi: {error}</p>
      )}

      {report && (!selected || report.years.length === 0) && (
        <p className="text-sm text-slate-500" data-testid="tax-empty">
          Chưa có giao dịch nào — thêm giao dịch ở trang Tài sản để có báo cáo thuế.
        </p>
      )}

      {selected && report && report.years.length > 0 && (
        <>
          {/* Bảng tổng theo năm */}
          <div className="rounded-lg bg-slate-900 p-4">
            <h2 className="mb-3 text-lg font-semibold">{yearLabel}</h2>
            <table className="w-full text-sm" data-testid="tax-table">
              <thead className="text-left text-slate-400">
                <tr>
                  <th className="py-2">Chỉ tiêu</th>
                  <th className="py-2 text-right">Giá trị</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-slate-800">
                  <td className="py-2">Giá trị bán</td>
                  <td className="py-2 text-right tabular-nums">{FORMAT_VND.format(selected.sellProceeds)}</td>
                </tr>
                <tr className="border-t border-slate-800">
                  <td className="py-2">Thuế GTGD 0,1%</td>
                  <td className="py-2 text-right tabular-nums">{FORMAT_VND.format(selected.tax0_1)}</td>
                </tr>
                <tr className="border-t border-slate-800">
                  <td className="py-2">Cổ tức</td>
                  <td className="py-2 text-right tabular-nums">{FORMAT_VND.format(selected.dividends)}</td>
                </tr>
                <tr className="border-t border-slate-800">
                  <td className="py-2">Phí</td>
                  <td className="py-2 text-right tabular-nums">{FORMAT_VND.format(selected.fees)}</td>
                </tr>
                <tr className="border-t border-slate-800">
                  <td className="py-2 font-medium">Lãi/lỗ FIFO (tham khảo)</td>
                  <td className={`py-2 text-right font-medium tabular-nums ${selected.realizedPnl >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                    {FORMAT_VND.format(selected.realizedPnl)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Expand byItem */}
          {selected.byItem.length > 0 && (
            <div className="rounded-lg bg-slate-900 p-4">
              <h3 className="mb-3 text-sm font-semibold text-slate-300">Chi tiết theo tài sản</h3>
              <table className="w-full text-sm" data-testid="tax-byitem">
                <thead className="text-left text-slate-400">
                  <tr>
                    <th className="py-2">Tài sản</th>
                    <th className="py-2 text-right">Giá trị bán</th>
                    <th className="py-2 text-right">Thuế 0,1%</th>
                    <th className="py-2 text-right">Cổ tức</th>
                    <th className="py-2 text-right">Phí</th>
                    <th className="py-2 text-right">Lãi/lỗ</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.byItem.map((it) => (
                    <tr key={`${it.itemId}-${it.itemName}`} className="border-t border-slate-800">
                      <td className="py-2">{it.itemName}</td>
                      <td className="py-2 text-right tabular-nums">{FORMAT_VND.format(it.sellProceeds)}</td>
                      <td className="py-2 text-right tabular-nums">{FORMAT_VND.format(it.tax0_1)}</td>
                      <td className="py-2 text-right tabular-nums">{FORMAT_VND.format(it.dividends)}</td>
                      <td className="py-2 text-right tabular-nums">{FORMAT_VND.format(it.fees)}</td>
                      <td className={`py-2 text-right tabular-nums ${it.realizedPnl >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                        {FORMAT_VND.format(it.realizedPnl)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Disclaimer bắt buộc — render từ response, KHÔNG hardcode */}
          <div className="rounded-lg border border-amber-700/50 bg-amber-900/30 p-4 text-sm text-amber-200" data-testid="tax-disclaimer">
            ⚠️ {report.disclaimer}
          </div>
        </>
      )}
    </div>
  );
}
