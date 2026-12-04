import type { Allocation, GoalResult } from "@smart-invest/shared";
import { Card, Disclaimer } from "../ui";

export interface AssetOption {
  assetClass: string;
  label: string;
  ticker: string;
}

/** Định dạng tiền VND rút gọn (K / tr / tỷ). */
export function formatVndCompact(v: number): string {
  if (Math.abs(v) >= 1e9) return `${(v / 1e9).toFixed(2)} tỷ`;
  if (Math.abs(v) >= 1e6) return `${(v / 1e6).toFixed(1)} tr`;
  if (Math.abs(v) >= 1e3) return `${(v / 1e3).toFixed(0)}K`;
  return v.toFixed(0);
}

export interface GoalResultsProps {
  result: GoalResult;
  /** Xác suất đạt mục tiêu (0–100). */
  successPct: number;
  /** Hệ số điều chỉnh theo GRI (null = không điều chỉnh). */
  griApplied: { factor: number; drift: number } | null;
  /** Danh sách loại tài sản để tra nhãn cho phân bổ đề xuất. */
  assetOptions: readonly AssetOption[];
}

/**
 * GoalResults — phần KẾT QUẢ của Goal Planner (tách từ GoalPlanner.tsx ở
 * si-ui-3 để file gọn).
 *
 * Màu TRUNG TÍNH: xác suất đạt mục tiêu nói bằng CHỮ (≥ 50% / dưới 50%),
 * không tô đỏ/xanh để ám chỉ tốt-xấu.
 */
export default function GoalResults({
  result,
  successPct,
  griApplied,
  assetOptions,
}: GoalResultsProps) {
  return (
    <div className="space-y-4">
      {/* Xác suất đạt mục tiêu — số TRUNG TÍNH; ngưỡng 50% nói bằng CHỮ
          (không dùng đỏ/xanh để ám chỉ tốt-xấu). */}
      <Card className="p-4 text-center">
        <p className="text-sm text-ink-subtle mb-1">Xác suất đạt mục tiêu</p>
        <p className="text-5xl font-bold tabular-nums text-ink">{successPct}%</p>
        <p className="mt-1 text-xs text-ink-muted">
          {successPct >= 50 ? "≥ 50% — trên ngưỡng tham chiếu" : "Dưới 50% — thấp hơn ngưỡng tham chiếu"}
        </p>
        <p className="text-xs text-ink-muted mt-1">
          ({result.scenarios} kịch bản Monte Carlo · max drawdown trung bình{" "}
          {(result.avgMaxDrawdown * 100).toFixed(1)}%)
        </p>
        {griApplied && (
          <Disclaimer className="mt-2 inline-block">
            Điều chỉnh theo GRI: vol ×{griApplied.factor.toFixed(2)}, drift{" "}
            {griApplied.drift.toFixed(1)}%/năm
          </Disclaimer>
        )}
      </Card>

      {/* P10/P50/P90 */}
      <Card className="p-4">
        <h2 className="text-lg font-semibold mb-3">Dải kết quả cuối kỳ</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="py-2">Kịch bản</th>
              <th className="py-2 text-right">Giá trị danh mục</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b">
              <td className="py-2">Pessimistic (P10)</td>
              <td className="py-2 text-right tabular-nums">{formatVndCompact(result.p10)} VND</td>
            </tr>
            <tr className="border-b">
              <td className="py-2 font-medium">Trung bình (P50)</td>
              <td className="py-2 text-right tabular-nums font-medium">{formatVndCompact(result.p50)} VND</td>
            </tr>
            <tr>
              <td className="py-2">Optimistic (P90)</td>
              <td className="py-2 text-right tabular-nums">{formatVndCompact(result.p90)} VND</td>
            </tr>
          </tbody>
        </table>
      </Card>

      {/* Phân bổ đề xuất */}
      <Card className="p-4">
        <h2 className="text-lg font-semibold mb-3">Phân bổ đề xuất</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="py-2">Asset class</th>
              <th className="py-2 text-right">Trọng số</th>
            </tr>
          </thead>
          <tbody>
            {result.suggestedAllocations.map((a: Allocation) => (
              <tr key={a.assetClass} className="border-b last:border-0">
                <td className="py-2">
                  {assetOptions.find((o) => o.assetClass === a.assetClass)?.label ?? a.assetClass}
                </td>
                <td className="py-2 text-right tabular-nums">{(a.weight * 100).toFixed(0)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {/* Disclaimer + nhãn "không phải dự đoán" (R13 khung pháp lý) */}
      <Disclaimer>
        <span className="font-semibold">
          Mô phỏng xác suất dựa trên dữ liệu lịch sử — KHÔNG phải dự đoán hay cam kết.
        </span>
        <span className="mt-1 block">{result.disclaimer}</span>
      </Disclaimer>
    </div>
  );
}
