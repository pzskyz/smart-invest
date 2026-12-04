import { useEffect, useMemo, useState } from "react";
import { API_BASE_URL, getAuthHeaders, getStoredUser } from "./api.js";
import { Button, Card, Notice, PageHeader, Select } from "./ui";
import TaxTables, { type TaxReportResponse, type TaxYearRow } from "./tax/TaxTables";

// ── B3-N22 — H1 phần 2: trang Thuế (dùng API B3-N21) ─────────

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
      <PageHeader title="Thuế — báo cáo FIFO theo năm" />

      {/* Chọn năm + export */}
      <Card className="flex flex-wrap items-center gap-4 p-4">
        <label className="flex items-center gap-2 text-sm text-ink">
          Năm:
          <Select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="w-auto"
            data-testid="year-select"
          >
            <option value="all">Tất cả các năm</option>
            {report?.years.map((y) => (
              <option key={y.year} value={String(y.year)}>
                {y.year}
              </option>
            ))}
          </Select>
        </label>
        <Button
          variant="primary"
          onClick={onExport}
          disabled={!selected}
          data-testid="export-csv"
        >
          ⬇ Xuất CSV
        </Button>
      </Card>

      {loading && <p className="text-sm text-ink-muted">Đang tải…</p>}
      {error ? (
        <Notice tone="caution" role="alert" title="Lỗi:">
          {error}
        </Notice>
      ) : null}

      {report && (!selected || report.years.length === 0) && (
        <p className="text-sm text-ink-subtle" data-testid="tax-empty">
          Chưa có giao dịch nào — thêm giao dịch ở trang Tài sản để có báo cáo thuế.
        </p>
      )}

      {selected && report && report.years.length > 0 && (
        <>
          <TaxTables
            selected={selected}
            yearLabel={yearLabel}
            disclaimer={report.disclaimer}
          />
        </>
      )}
    </div>
  );
}
