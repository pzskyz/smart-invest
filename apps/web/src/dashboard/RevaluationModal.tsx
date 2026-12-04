import { Button, Field, Input } from "../ui";

export interface RevaluationModalProps {
  /** Giá trị mới (raw string — người dùng gõ). */
  value: string;
  onValueChange: (v: string) => void;
  error: string | null;
  busy: boolean;
  onSubmit: () => void;
  onCancel: () => void;
}

/**
 * B3-N38: modal định giá lại tài sản — nhập TỔNG giá trị hiện tại, ghi
 * giao dịch type=revaluation (qty=1) hôm nay.
 */
export default function RevaluationModal({
  value,
  onValueChange,
  error,
  busy,
  onSubmit,
  onCancel,
}: RevaluationModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" data-testid="reval-modal">
      <div className="w-96 rounded-panel border border-line bg-panel p-6">
        <h3 className="mb-2 text-lg font-semibold">Định giá lại tài sản</h3>
        <p className="mb-3 text-xs text-ink-muted">
          Nhập TỔNG giá trị hiện tại — ghi giao dịch type revaluation (qty=1) hôm nay.
        </p>
        <Field label="Giá trị mới" htmlFor="reval-price" error={error}>
          <Input
            id="reval-price"
            type="text"
            placeholder="VD: 2500000000"
            value={value}
            invalid={Boolean(error)}
            onChange={(e) => onValueChange(e.target.value)}
            data-testid="reval-price-input"
          />
        </Field>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={onCancel}>
            Hủy
          </Button>
          <Button variant="primary" disabled={busy} onClick={onSubmit} data-testid="reval-submit">
            {busy ? "Đang ghi..." : "Ghi định giá"}
          </Button>
        </div>
      </div>
    </div>
  );
}
