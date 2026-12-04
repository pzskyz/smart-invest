import { Button, Card, Field, Notice, Select, Textarea } from "../ui";
import { SOURCES, TEMPLATE_SAMPLE, type BrokerSource } from "./types";

export interface Step1SourceProps {
  source: BrokerSource;
  onSourceChange: (s: BrokerSource) => void;
  csv: string;
  onCsvChange: (v: string) => void;
  onFile: (file: File) => void;
  onPreview: () => void;
  loading: boolean;
  error: string | null;
}

/**
 * Bước 1 — chọn nguồn (SSI/TCBS/VNDirect/Template) + dán CSV (hoặc chọn file
 * đọc client-side). Tách từ ImportWizard.tsx ở si-ui-4 để file gọn.
 */
export default function Step1Source({
  source,
  onSourceChange,
  csv,
  onCsvChange,
  onFile,
  onPreview,
  loading,
  error,
}: Step1SourceProps) {
  return (
    <Card className="p-4" data-testid="step1">
      <Field label="Nguồn:" htmlFor="import-source">
        <Select
          id="import-source"
          value={source}
          onChange={(e) => onSourceChange(e.target.value as BrokerSource)}
          className="w-auto"
          data-testid="source-select"
        >
          {SOURCES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </Select>
      </Field>
      {/* B3-N36: template điền tay — hiển thị mẫu cho user copy về điền */}
      {source === "template" ? (
        <div className="mt-3 rounded-control border border-line-strong bg-raised/60 p-3" data-testid="template-sample">
          <p className="text-sm font-medium text-ink">
            Mẫu template điền tay — copy về Numbers/Excel/Google Sheets rồi điền:
          </p>
          <pre className="mt-2 overflow-x-auto font-mono text-xs text-ink">{TEMPLATE_SAMPLE}</pre>
          <ul className="mt-2 space-y-1 text-xs text-ink-muted">
            <li>• Loại: mua / bán / cổ tức / phí.</li>
            <li>• Ngày dd/mm/yyyy. Cổ tức/phí điền giá trị vào cột Giá, bỏ trống Số lượng và Phí.</li>
            <li>• Dán lại TSV từ spreadsheet giữ nguyên cũng ăn (không cần chuyển CSV phẩy).</li>
          </ul>
          <Button
            variant="secondary"
            size="sm"
            className="mt-2"
            onClick={() => onCsvChange(TEMPLATE_SAMPLE)}
            data-testid="btn-fill-sample"
          >
            Điền mẫu thử
          </Button>
        </div>
      ) : null}
      <Field
        className="mt-3"
        label={
          source === "template"
            ? "Dán template đã điền (TSV từ spreadsheet hoặc CSV phẩy):"
            : "Dán nội dung CSV (hoặc chọn file):"
        }
        htmlFor="import-csv"
      >
        <Textarea
          id="import-csv"
          value={csv}
          onChange={(e) => onCsvChange(e.target.value)}
          rows={8}
          className="font-mono text-xs"
          placeholder={
            source === "template"
              ? "Dán template đã điền — giữ nguyên TSV nếu dán từ spreadsheet..."
              : "Dán CSV xuất từ CTCK..."
          }
          data-testid="csv-input"
        />
      </Field>
      <input
        type="file"
        accept=".csv,text/csv"
        onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
        className="mt-2 text-sm text-ink-muted"
        data-testid="csv-file"
      />
      <Button
        variant="primary"
        className="mt-3"
        onClick={onPreview}
        disabled={loading || !csv.trim()}
        data-testid="btn-preview"
      >
        {loading ? "Đang parse…" : "Preview"}
      </Button>
      {error ? (
        <Notice tone="caution" role="alert" className="mt-2" data-testid="import-error">
          {error}
        </Notice>
      ) : null}
    </Card>
  );
}
