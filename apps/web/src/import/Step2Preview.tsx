import { Button, Card } from "../ui";
import type { PreviewResponse } from "./types";

export interface Step2PreviewProps {
  preview: PreviewResponse;
  onBack: () => void;
  onNext: () => void;
}

/**
 * Bước 2 — Preview: bảng transactions + dòng lỗi (skip, không dừng file) +
 * meta.assumptions (CẦN XÁC MINH cho user). Tách từ ImportWizard.tsx ở si-ui-4.
 */
export default function Step2Preview({ preview, onBack, onNext }: Step2PreviewProps) {
  return (
    <Card className="p-4" data-testid="step2">
      <h2 className="text-lg font-semibold">Preview — kiểm tra trước khi ghi</h2>
      <p className="mt-1 text-xs text-ink-subtle" data-testid="import-meta">
        Nguồn: {preview.meta.source} · OK: {preview.meta.okLines} · Lỗi: {preview.meta.errorLines}
      </p>

      {/* Assumptions từ meta — CẦN XÁC MINH cho user (AC4) */}
      {preview.meta.assumptions.map((a) => (
        <p
          key={a}
          className="mt-2 rounded-control border border-caution-line/50 bg-caution-panel px-3 py-2 text-xs text-caution"
          data-testid="import-assumptions"
        >
          ⚠️ {a}
        </p>
      ))}

      {/* Bảng transactions */}
      {preview.preview.length > 0 ? (
        <table className="mt-3 w-full text-sm" data-testid="preview-table">
          <thead className="text-left text-ink-muted">
            <tr>
              <th className="py-1">Loại</th>
              <th className="py-1 text-right">Qty</th>
              <th className="py-1 text-right">Giá</th>
              <th className="py-1 text-right">Phí</th>
              <th className="py-1">Ngày</th>
            </tr>
          </thead>
          <tbody>
            {preview.preview.map((tx, i) => (
              <tr key={i} className="border-t border-line">
                <td className="py-1">{tx.type}</td>
                <td className="py-1 text-right tabular-nums">{tx.qty}</td>
                <td className="py-1 text-right tabular-nums">{tx.price}</td>
                <td className="py-1 text-right tabular-nums">{tx.fee}</td>
                <td className="py-1">{tx.date}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}

      {/* Errors theo dòng (AC2) — dòng lỗi tô cảnh báo */}
      {preview.errors.length > 0 ? (
        <div className="mt-3 rounded-control bg-caution-panel p-3" data-testid="import-errors">
          <p className="text-sm font-medium text-caution">
            {preview.errors.length} dòng lỗi (skip, không dừng file):
          </p>
          <ul className="mt-1 space-y-1 text-xs text-caution">
            {preview.errors.map((e, i) => (
              <li key={i} className="text-caution">
                Dòng {e.line}: {e.reason}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-3 flex gap-3">
        <Button variant="secondary" onClick={onBack}>
          ← Sửa lại
        </Button>
        <Button variant="primary" onClick={onNext} data-testid="btn-goto-step3">
          Tiếp → Chọn nhóm &amp; Commit
        </Button>
      </div>
    </Card>
  );
}
