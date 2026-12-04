import { Button, Card, Input, Select } from "../ui";
import type { AssetOption } from "./GoalResults";

export interface GoalFormProps {
  targetType: "amount" | "return";
  onTargetTypeChange: (v: "amount" | "return") => void;
  targetAmount: string;
  onTargetAmountChange: (v: string) => void;
  targetReturn: string;
  onTargetReturnChange: (v: string) => void;
  horizonYears: number;
  onHorizonYearsChange: (v: number) => void;
  maxDrawdownTolerance: number;
  onMaxDrawdownToleranceChange: (v: number) => void;
  initialCapital: string;
  onInitialCapitalChange: (v: string) => void;
  monthlyContribution: string;
  onMonthlyContributionChange: (v: string) => void;
  selectedClasses: string[];
  onToggleClass: (assetClass: string) => void;
  currentGri: string;
  onCurrentGriChange: (v: string) => void;
  /** GRI tự điền từ /api/gri/current (null = không có). */
  griSnapshot: { date: string; gri: number } | null;
  assetOptions: readonly AssetOption[];
  onRun: () => void;
  loading: boolean;
  /** Ghi chú sau khi điền form từ mục tiêu gợi ý. */
  appliedNote: string | null;
}

/**
 * GoalForm — form nhập tham số mô phỏng của Goal Planner (tách từ
 * GoalPlanner.tsx ở si-ui-3 để file gọn). Chỉ điều khiển — không gọi API.
 */
export default function GoalForm({
  targetType,
  onTargetTypeChange,
  targetAmount,
  onTargetAmountChange,
  targetReturn,
  onTargetReturnChange,
  horizonYears,
  onHorizonYearsChange,
  maxDrawdownTolerance,
  onMaxDrawdownToleranceChange,
  initialCapital,
  onInitialCapitalChange,
  monthlyContribution,
  onMonthlyContributionChange,
  selectedClasses,
  onToggleClass,
  currentGri,
  onCurrentGriChange,
  griSnapshot,
  assetOptions,
  onRun,
  loading,
  appliedNote,
}: GoalFormProps) {
  return (
    <Card className="space-y-4 p-4">
      {appliedNote ? (
        <p className="text-xs text-ink-muted" data-testid="ls-applied-note">
          {appliedNote}
        </p>
      ) : null}
      {/* Dạng mục tiêu (Q05: cả 2 dạng) */}
      <div>
        <label className="block text-sm font-medium mb-1">Dạng mục tiêu</label>
        <Select
          value={targetType}
          onChange={(e) => onTargetTypeChange(e.target.value as "amount" | "return")}
          className="w-auto"
        >
          <option value="amount">Số tiền cuối kỳ (VND)</option>
          <option value="return">% lợi nhuận mỗi năm</option>
        </Select>
      </div>

      <div>
        <label className="block text-sm font-medium mb-1">
          {targetType === "amount" ? "Số tiền mục tiêu (VND)" : "Mục tiêu % return/năm"}
        </label>
        <Input
          type="number"
          value={targetType === "amount" ? targetAmount : targetReturn}
          onChange={(e) =>
            targetType === "amount" ? onTargetAmountChange(e.target.value) : onTargetReturnChange(e.target.value)
          }
          className="w-48"
        />
      </div>

      {/* Horizon slider */}
      <div>
        <label className="block text-sm font-medium mb-1">
          Thời hạn đầu tư: {horizonYears} năm
        </label>
        <Input
          type="range"
          min="1"
          max="30"
          value={horizonYears}
          onChange={(e) => onHorizonYearsChange(Number(e.target.value))}
          className="w-full"
        />
      </div>

      {/* Risk tolerance slider */}
      <div>
        <label className="block text-sm font-medium mb-1">
          Rủi ro tối đa chấp nhận (max drawdown): {maxDrawdownTolerance}%
        </label>
        <Input
          type="range"
          min="5"
          max="50"
          value={maxDrawdownTolerance}
          onChange={(e) => onMaxDrawdownToleranceChange(Number(e.target.value))}
          className="w-full"
        />
      </div>

      {/* Capital + monthly contribution */}
      <div className="flex gap-4">
        <div>
          <label className="block text-sm font-medium mb-1">Vốn ban đầu (VND)</label>
          <Input
            type="number"
            value={initialCapital}
            onChange={(e) => onInitialCapitalChange(e.target.value)}
            className="w-40"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Đóng góp hàng tháng (VND, tùy chọn)</label>
          <Input
            type="number"
            value={monthlyContribution}
            onChange={(e) => onMonthlyContributionChange(e.target.value)}
            className="w-40"
          />
        </div>
      </div>

      {/* Candidate asset classes */}
      <div>
        <label className="block text-sm font-medium mb-2">Asset class có thể phân bổ (chọn ≥2)</label>
        <div className="flex flex-wrap gap-3">
          {assetOptions.map((opt) => (
            <label key={opt.assetClass} className="flex items-center gap-1 text-sm">
              <Input
                type="checkbox"
                checked={selectedClasses.includes(opt.assetClass)}
                onChange={() => onToggleClass(opt.assetClass)}
                className="rounded"
              />
              {opt.label}
            </label>
          ))}
        </div>
      </div>

      {/* GRI hiện tại (optional — B3-N11) */}
      <div>
        <label className="block text-sm font-medium mb-1">GRI hiện tại (0–100, để trống = bỏ qua)</label>
        <Input
          type="number"
          min="0"
          max="100"
          value={currentGri}
          onChange={(e) => onCurrentGriChange(e.target.value)}
          placeholder="VD: 65"
          className="w-40"
        />
        {griSnapshot && (
          <p className="text-xs text-ink-muted mt-1">
            GRI phiên {griSnapshot.date}: {griSnapshot.gri.toFixed(1)} (tự điền — có thể sửa)
          </p>
        )}
        <p className="text-xs text-ink-muted mt-1">
          GRI cao → volatility phóng đại + drift giảm → dải kết quả dẹt xuống.
        </p>
      </div>

      <Button variant="primary" onClick={onRun} disabled={loading}>
        {loading ? "Đang mô phỏng..." : "Chạy mô phỏng"}
      </Button>
    </Card>
  );
}
