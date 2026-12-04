import { BACKTEST_DISCLAIMER, type BacktestModelResult, type BacktestRunResponse } from "@smart-invest/shared";
import { Card, Disclaimer } from "../ui";

export function formatPct(v: number): string {
  return `${(v * 100).toFixed(2)}%`;
}

export function formatNum(v: number): string {
  if (Math.abs(v) >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
  if (Math.abs(v) >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
  if (Math.abs(v) >= 1e3) return `${(v / 1e3).toFixed(1)}K`;
  return v.toFixed(0);
}

/**
 * ModelResults — phần KẾT QUẢ của Model Lab (tách từ ModelLab.tsx ở si-ui-3
 * để file gọn).
 *
 * Màu TRUNG TÍNH: max drawdown là số ÂM (ký hiệu − nói sẵn chiều) — không tô
 * đỏ để ám chỉ "xấu".
 */
export default function ModelResults({ result }: { result: BacktestRunResponse }) {
  return (
    <div className="space-y-4">
      {/* Comparison table */}
      <Card className="p-4">
        <h2 className="text-lg font-semibold mb-3">So sánh mô hình</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="py-2">Mô hình</th>
              <th className="py-2 text-right">CAGR</th>
              <th className="py-2 text-right">Volatility</th>
              <th className="py-2 text-right">Max DD</th>
              <th className="py-2 text-right">Sharpe</th>
              <th className="py-2 text-right">Rebalance</th>
            </tr>
          </thead>
          <tbody>
            {result.models.map((m: BacktestModelResult) => (
              <tr key={m.label} className="border-b">
                <td className="py-2 font-medium">{m.label}</td>
                <td className="py-2 text-right tabular-nums">{formatPct(m.cagr)}</td>
                <td className="py-2 text-right tabular-nums">{formatPct(m.volatility)}</td>
                <td className="py-2 text-right tabular-nums text-ink">{formatPct(m.maxDrawdown)}</td>
                <td
                  className="py-2 text-right tabular-nums"
                  title={m.sharpe === null ? "không biến động — Sharpe không áp dụng" : undefined}
                >
                  {m.sharpe === null ? "—" : m.sharpe.toFixed(2)}
                </td>
                <td className="py-2 text-right tabular-nums">{m.rebalanceEvents}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {/* Equity curve (text representation) */}
      <Card className="p-4">
        <h2 className="text-lg font-semibold mb-3">Chuỗi giá trị danh mục</h2>
        {result.models.slice(0, 1).map((m) => (
          <div key={m.label}>
            <p className="text-sm mb-2">
              <span className="font-medium">{m.label}</span>:{" "}
              {formatNum(m.equityCurve[0]?.value ?? 0)} →{" "}
              {formatNum(m.equityCurve[m.equityCurve.length - 1]?.value ?? 0)} (
              {result.models[0]?.equityCurve.length ?? 0} phiên)
            </p>
            <p className="text-sm mb-2">
              <span className="font-medium">Benchmark ({result.benchmarkTicker})</span>:{" "}
              {formatNum(m.benchmarkEquity[0]?.value ?? 0)} →{" "}
              {formatNum(m.benchmarkEquity[m.benchmarkEquity.length - 1]?.value ?? 0)} (
              {m.benchmarkEquity.length} phiên)
            </p>
          </div>
        ))}
      </Card>

      {/* Sự kiện trong kỳ (B3-N09b — timeline annotation R14) */}
      <Card className="p-4">
        <h2 className="text-lg font-semibold mb-3">
          Sự kiện kinh tế-địa chính trị trong kỳ ({result.events?.length ?? 0})
        </h2>
        {result.events && result.events.length > 0 ? (
          <ul className="space-y-1 text-sm">
            {result.events.map((e) => (
              <li key={`${e.date}-${e.event}`} className="flex gap-2" title={e.impactHint}>
                <span className="font-mono text-ink-subtle">{e.date}</span>
                <span className="font-medium">{e.event}</span>
                <span className="ml-auto rounded bg-raised px-2 text-xs text-ink-subtle">{e.category}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-subtle">Kỳ này không có sự kiện nào trong dataset.</p>
        )}
        <p className="mt-3 text-xs text-ink-muted">
          Nguồn: research/data/events_geopolitical.csv — 38 sự kiện 2020-2025 (R14)
        </p>
      </Card>

      {/* Disclaimer */}
      <Disclaimer>{result.disclaimer || BACKTEST_DISCLAIMER}</Disclaimer>
    </div>
  );
}
