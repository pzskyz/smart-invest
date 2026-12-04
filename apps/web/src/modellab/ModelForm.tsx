import { Button, Card, Input, Select } from "../ui";

export interface ModelAssetOption {
  assetClass: string;
  label: string;
  ticker: string;
}

export interface ModelBenchmarkOption {
  ticker: string;
  label: string;
}

export interface ModelFormProps {
  assetOptions: readonly ModelAssetOption[];
  selectedAssets: string[];
  onToggleAsset: (assetClass: string) => void;
  weights: Record<string, number>;
  onWeightChange: (assetClass: string, weight: number) => void;
  formatPct: (v: number) => string;
  startDate: string;
  onStartDateChange: (v: string) => void;
  endDate: string;
  onEndDateChange: (v: string) => void;
  rebalance: "none" | "monthly" | "quarterly" | "annual";
  onRebalanceChange: (v: "none" | "monthly" | "quarterly" | "annual") => void;
  benchmarkOptions: readonly ModelBenchmarkOption[];
  benchmark: string;
  onBenchmarkChange: (v: string) => void;
  initialCapital: string;
  onInitialCapitalChange: (v: string) => void;
  comparePresets: boolean;
  onComparePresetsChange: (v: boolean) => void;
  onRun: () => void;
  loading: boolean;
}

/**
 * ModelForm — form chạy backtest của Model Lab (tách từ ModelLab.tsx ở
 * si-ui-3 để file gọn). Chỉ điều khiển — không gọi API.
 */
export default function ModelForm({
  assetOptions,
  selectedAssets,
  onToggleAsset,
  weights,
  onWeightChange,
  formatPct,
  startDate,
  onStartDateChange,
  endDate,
  onEndDateChange,
  rebalance,
  onRebalanceChange,
  benchmarkOptions,
  benchmark,
  onBenchmarkChange,
  initialCapital,
  onInitialCapitalChange,
  comparePresets,
  onComparePresetsChange,
  onRun,
  loading,
}: ModelFormProps) {
  return (
    <Card className="space-y-4 p-4">
      {/* Asset selection + weights */}
      <div>
        <label className="block text-sm font-medium mb-2">Phân bổ tài sản</label>
        <div className="space-y-2">
          {assetOptions.map((opt) => (
            <div key={opt.assetClass} className="flex items-center gap-3">
              <Input
                type="checkbox"
                checked={selectedAssets.includes(opt.assetClass)}
                onChange={() => onToggleAsset(opt.assetClass)}
                className="rounded"
              />
              <span className="w-48 text-sm">{opt.label}</span>
              {selectedAssets.includes(opt.assetClass) && (
                <>
                  <Input
                    type="range"
                    min="0"
                    max="100"
                    value={Math.round((weights[opt.assetClass] ?? 0) * 100)}
                    onChange={(e) => onWeightChange(opt.assetClass, Number(e.target.value) / 100)}
                    className="flex-1"
                  />
                  <span className="w-12 text-right text-sm tabular-nums">
                    {formatPct(weights[opt.assetClass] ?? 0)}
                  </span>
                </>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Period */}
      <div className="flex gap-4">
        <div>
          <label className="block text-sm font-medium mb-1">Từ ngày</label>
          <Input
            type="date"
            value={startDate}
            onChange={(e) => onStartDateChange(e.target.value)}
            className="w-auto"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Đến ngày</label>
          <Input
            type="date"
            value={endDate}
            onChange={(e) => onEndDateChange(e.target.value)}
            className="w-auto"
          />
        </div>
      </div>

      {/* Rebalance + benchmark + capital */}
      <div className="flex flex-wrap gap-4">
        <div>
          <label className="block text-sm font-medium mb-1">Tái cơ cấu</label>
          <Select
            value={rebalance}
            onChange={(e) => onRebalanceChange(e.target.value as typeof rebalance)}
            className="w-auto"
          >
            <option value="none">Không</option>
            <option value="monthly">Hàng tháng</option>
            <option value="quarterly">Hàng quý</option>
            <option value="annual">Hàng năm</option>
          </Select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Benchmark</label>
          <Select value={benchmark} onChange={(e) => onBenchmarkChange(e.target.value)} className="w-auto">
            {benchmarkOptions.map((b) => (
              <option key={b.ticker} value={b.ticker}>
                {b.label}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Vốn ban đầu (VND)</label>
          <Input
            type="number"
            value={initialCapital}
            onChange={(e) => onInitialCapitalChange(e.target.value)}
            className="w-32"
          />
        </div>
        <div className="flex items-end gap-2">
          <label className="flex items-center gap-2 text-sm">
            <Input
              type="checkbox"
              checked={comparePresets}
              onChange={(e) => onComparePresetsChange(e.target.checked)}
              className="rounded"
            />
            So sánh với mô hình mẫu
          </label>
        </div>
      </div>

      <Button variant="primary" onClick={onRun} disabled={loading}>
        {loading ? "Đang chạy..." : "Chạy backtest"}
      </Button>
    </Card>
  );
}
