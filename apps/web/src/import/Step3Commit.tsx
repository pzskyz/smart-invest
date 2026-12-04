import { Button, Card, Field, Notice, Select } from "../ui";
import type { AssetGroup } from "./types";

export interface Step3CommitProps {
  /** Số giao dịch sẽ import (hiển thị xác nhận). */
  txCount: number;
  groups: AssetGroup[];
  groupId: string;
  onGroupChange: (v: string) => void;
  onBack: () => void;
  onCommit: () => void;
  loading: boolean;
  error: string | null;
}

/**
 * Bước 3 — chọn nhóm tài sản (API nhóm có sẵn) + xác nhận import.
 * Tách từ ImportWizard.tsx ở si-ui-4 để file gọn.
 */
export default function Step3Commit({
  txCount,
  groups,
  groupId,
  onGroupChange,
  onBack,
  onCommit,
  loading,
  error,
}: Step3CommitProps) {
  return (
    <Card className="p-4" data-testid="step3">
      <h2 className="text-lg font-semibold">Chọn nhóm &amp; xác nhận import</h2>
      <Field className="mt-3" label="Nhóm tài sản:" htmlFor="import-group">
        <Select
          id="import-group"
          value={groupId}
          onChange={(e) => onGroupChange(e.target.value)}
          className="w-auto"
          data-testid="group-select"
        >
          {groups.length === 0 && <option value="">(Không có nhóm — tạo ở trang Tài sản)</option>}
          {groups.map((g) => (
            <option key={g.id} value={String(g.id)}>
              {g.name}
            </option>
          ))}
        </Select>
      </Field>
      <p className="mt-2 text-xs text-ink-subtle">
        Sẽ import {txCount} giao dịch vào nhóm đã chọn (groupId {groupId || "—"} thuộc user của bạn — API kiểm tra scope).
      </p>
      <div className="mt-3 flex gap-3">
        <Button variant="secondary" onClick={onBack}>
          ← Quay lại preview
        </Button>
        <Button variant="primary" onClick={onCommit} disabled={loading || !groupId} data-testid="btn-commit">
          {loading ? "Đang import…" : "Xác nhận import"}
        </Button>
      </div>
      {error ? (
        <Notice tone="caution" role="alert" className="mt-2" data-testid="import-error">
          {error}
        </Notice>
      ) : null}
    </Card>
  );
}
