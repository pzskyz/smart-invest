import { useState, useCallback } from "react";
import { API_BASE_URL, getAuthHeaders } from "./api.js";
import { BACKTEST_DISCLAIMER } from "@smart-invest/shared";
import type {
  Allocation,
  BacktestModelResult,
  BacktestRunResponse,
} from "@smart-invest/shared";

// ── Asset class options ─────────────────────────────────────

interface AssetOption {
  assetClass: string;
  label: string;
  ticker: string;
}

const ASSET_OPTIONS: AssetOption[] = [
  { assetClass: "securities", label: "Cổ phiếu VN (VN-Index)", ticker: "VNINDEX" },
  { assetClass: "vn30", label: "VN30", ticker: "VN30" },
  { assetClass: "gold", label: "Vàng (GC=F)", ticker: "GC=F" },
  { assetClass: "vix", label: "VIX", ticker: "^VIX" },
  { assetClass: "sp500", label: "S&P 500", ticker: "^GSPC" },
  { assetClass: "dxy", label: "DXY", ticker: "DX-Y.NYB" },
  { assetClass: "usdvnd", label: "USD/VND", ticker: "USDVND=X" },
  { assetClass: "btc", label: "Bitcoin", ticker: "BTC-USD" },
  { assetClass: "treasury", label: "Treasury 10Y", ticker: "^TNX" },
  { assetClass: "copper", label: "Copper", ticker: "HG=F" },
];

const BENCHMARK_OPTIONS = [
  { ticker: "VNINDEX", label: "VN-Index" },
  { ticker: "VN30", label: "VN30" },
];

const PRESET_MODELS: { label: string; allocations: Allocation[]; benchmark: string }[] = [
  {
    label: "100% Cổ phiếu VN",
    allocations: [{ assetClass: "securities", weight: 1.0 }],
    benchmark: "VNINDEX",
  },
  {
    label: "60/40 VN-Index/Vàng",
    allocations: [
      { assetClass: "securities", weight: 0.6 },
      { assetClass: "gold", weight: 0.4 },
    ],
    benchmark: "VNINDEX",
  },
  {
    label: "50/50 VN30/S&P 500",
    allocations: [
      { assetClass: "vn30", weight: 0.5 },
      { assetClass: "sp500", weight: 0.5 },
    ],
    benchmark: "VN30",
  },
];

// ── Helpers ──────────────────────────────────────────────────

function formatPct(v: number): string {
  return `${(v * 100).toFixed(2)}%`;
}

function formatNum(v: number): string {
  if (Math.abs(v) >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
  if (Math.abs(v) >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
  if (Math.abs(v) >= 1e3) return `${(v / 1e3).toFixed(1)}K`;
  return v.toFixed(0);
}

// Normalize weights to sum to 1.0
function normalizeWeights(allocs: Allocation[]): Allocation[] {
  const total = allocs.reduce((s, a) => s + a.weight, 0);
  if (total === 0) return allocs;
  return allocs.map((a) => ({ ...a, weight: a.weight / total }));
}

// ── Component ────────────────────────────────────────────────

export default function ModelLab() {
  const [selectedAssets, setSelectedAssets] = useState<string[]>(["securities", "gold"]);
  const [weights, setWeights] = useState<Record<string, number>>({
    securities: 0.6,
    gold: 0.4,
  });
  const [startDate, setStartDate] = useState("2020-01-02");
  const [endDate, setEndDate] = useState("2025-10-29");
  const [rebalance, setRebalance] = useState<"none" | "monthly" | "quarterly" | "annual">("quarterly");
  const [benchmark, setBenchmark] = useState("VNINDEX");
  const [initialCapital, setInitialCapital] = useState("1000000");
  const [comparePresets, setComparePresets] = useState(true);
  const [result, setResult] = useState<BacktestRunResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAssetToggle = (assetClass: string) => {
    setSelectedAssets((prev) => {
      if (prev.includes(assetClass)) {
        const next = prev.filter((a) => a !== assetClass);
        if (next.length === 0) return prev; // giữ ít nhất 1
        const newWeights = { ...weights };
        delete newWeights[assetClass];
        setWeights(normalizeWeights(Object.entries(newWeights).map(([k, v]) => ({ assetClass: k, weight: v } as Allocation))).reduce((acc, a) => ({ ...acc, [a.assetClass]: a.weight }), {}));
        return next;
      }
      return [...prev, assetClass];
    });
  };

  const handleWeightChange = (assetClass: string, value: number) => {
    setWeights((prev) => {
      const next = { ...prev, [assetClass]: value };
      const normalized = normalizeWeights(Object.entries(next).map(([k, v]) => ({ assetClass: k, weight: v } as Allocation)));
      return normalized.reduce((acc, a) => ({ ...acc, [a.assetClass]: a.weight }), {});
    });
  };

  const runBacktest = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const userAllocations: Allocation[] = selectedAssets.map((ac) => ({
        assetClass: ac,
        weight: weights[ac] ?? 0,
      }));
      const userAssetMap: Record<string, string> = {};
      for (const ac of selectedAssets) {
        const opt = ASSET_OPTIONS.find((o) => o.assetClass === ac);
        if (opt) userAssetMap[ac] = opt.ticker;
      }

      const models: Array<{
        label: string;
        allocations: Allocation[];
        assetMap: Record<string, string>;
        period: { startDate: string; endDate: string };
        rebalance: { frequency: string };
        fees: { rate: number };
        initialCapital: number;
        benchmarkTicker: string;
      }> = [
        {
          label: "Mô hình của tôi",
          allocations: userAllocations,
          assetMap: userAssetMap,
          period: { startDate, endDate },
          rebalance: { frequency: rebalance },
          fees: { rate: 0.0015 },
          initialCapital: Number(initialCapital) || 1_000_000,
          benchmarkTicker: benchmark,
        },
      ];

      if (comparePresets) {
        for (const preset of PRESET_MODELS) {
          const presetAssetMap: Record<string, string> = {};
          for (const alloc of preset.allocations) {
            const opt = ASSET_OPTIONS.find((o) => o.assetClass === alloc.assetClass);
            if (opt) presetAssetMap[alloc.assetClass] = opt.ticker;
          }
          models.push({
            label: preset.label,
            allocations: preset.allocations,
            assetMap: presetAssetMap,
            period: { startDate, endDate },
            rebalance: { frequency: rebalance },
            fees: { rate: 0.0015 },
            initialCapital: Number(initialCapital) || 1_000_000,
            benchmarkTicker: preset.benchmark,
          });
        }
      }

      const res = await fetch(`${API_BASE_URL}/api/backtest/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ models }),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error(errBody.error || `HTTP ${res.status}`);
      }

      const data: BacktestRunResponse = await res.json();
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [selectedAssets, weights, startDate, endDate, rebalance, benchmark, initialCapital, comparePresets]);

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-6">
      <h1 className="text-2xl font-bold">Model Lab — Backtest</h1>

      {/* ── Form ── */}
      <div className="border rounded-lg p-4 space-y-4">
        {/* Asset selection + weights */}
        <div>
          <label className="block text-sm font-medium mb-2">Phân bổ tài sản</label>
          <div className="space-y-2">
            {ASSET_OPTIONS.map((opt) => (
              <div key={opt.assetClass} className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={selectedAssets.includes(opt.assetClass)}
                  onChange={() => handleAssetToggle(opt.assetClass)}
                  className="rounded"
                />
                <span className="w-48 text-sm">{opt.label}</span>
                {selectedAssets.includes(opt.assetClass) && (
                  <>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={Math.round((weights[opt.assetClass] ?? 0) * 100)}
                      onChange={(e) => handleWeightChange(opt.assetClass, Number(e.target.value) / 100)}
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
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="border rounded px-2 py-1 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Đến ngày</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="border rounded px-2 py-1 text-sm"
            />
          </div>
        </div>

        {/* Rebalance + benchmark + capital */}
        <div className="flex flex-wrap gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Tái cơ cấu</label>
            <select
              value={rebalance}
              onChange={(e) => setRebalance(e.target.value as typeof rebalance)}
              className="border rounded px-2 py-1 text-sm"
            >
              <option value="none">Không</option>
              <option value="monthly">Hàng tháng</option>
              <option value="quarterly">Hàng quý</option>
              <option value="annual">Hàng năm</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Benchmark</label>
            <select
              value={benchmark}
              onChange={(e) => setBenchmark(e.target.value)}
              className="border rounded px-2 py-1 text-sm"
            >
              {BENCHMARK_OPTIONS.map((b) => (
                <option key={b.ticker} value={b.ticker}>{b.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Vốn ban đầu (VND)</label>
            <input
              type="number"
              value={initialCapital}
              onChange={(e) => setInitialCapital(e.target.value)}
              className="border rounded px-2 py-1 text-sm w-32"
            />
          </div>
          <div className="flex items-end gap-2">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={comparePresets}
                onChange={(e) => setComparePresets(e.target.checked)}
                className="rounded"
              />
              So sánh với mô hình mẫu
            </label>
          </div>
        </div>

        <button
          onClick={runBacktest}
          disabled={loading}
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50 text-sm"
        >
          {loading ? "Đang chạy..." : "Chạy backtest"}
        </button>
      </div>

      {/* ── Error ── */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
          Lỗi: {error}
        </div>
      )}

      {/* ── Results ── */}
      {result && (
        <div className="space-y-4">
          {/* Comparison table */}
          <div className="border rounded-lg p-4">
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
                    <td className="py-2 text-right tabular-nums text-red-600">{formatPct(m.maxDrawdown)}</td>
                    <td className="py-2 text-right tabular-nums">{m.sharpe.toFixed(2)}</td>
                    <td className="py-2 text-right tabular-nums">{m.rebalanceEvents}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Equity curve (text representation) */}
          <div className="border rounded-lg p-4">
            <h2 className="text-lg font-semibold mb-3">Chuỗi giá trị danh mục</h2>
            {result.models.slice(0, 1).map((m) => (
              <div key={m.label}>
                <p className="text-sm mb-2">
                  <span className="font-medium">{m.label}</span>: {formatNum(m.equityCurve[0]?.value ?? 0)} → {formatNum(m.equityCurve[m.equityCurve.length - 1]?.value ?? 0)} ({result.models[0]?.equityCurve.length ?? 0} phiên)
                </p>
                <p className="text-sm mb-2">
                  <span className="font-medium">Benchmark ({result.benchmarkTicker})</span>: {formatNum(m.benchmarkEquity[0]?.value ?? 0)} → {formatNum(m.benchmarkEquity[m.benchmarkEquity.length - 1]?.value ?? 0)} ({m.benchmarkEquity.length} phiên)
                </p>
              </div>
            ))}
          </div>

          {/* Sự kiện trong kỳ (B3-N09b — timeline annotation R14) */}
          <div className="border rounded-lg p-4">
            <h2 className="text-lg font-semibold mb-3">
              Sự kiện kinh tế-địa chính trị trong kỳ ({result.events?.length ?? 0})
            </h2>
            {result.events && result.events.length > 0 ? (
              <ul className="space-y-1 text-sm">
                {result.events.map((e) => (
                  <li key={`${e.date}-${e.event}`} className="flex gap-2" title={e.impactHint}>
                    <span className="font-mono text-slate-500">{e.date}</span>
                    <span className="font-medium">{e.event}</span>
                    <span className="ml-auto rounded bg-slate-100 px-2 text-xs text-slate-600">
                      {e.category}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">Kỳ này không có sự kiện nào trong dataset.</p>
            )}
            <p className="mt-3 text-xs text-slate-400">
              Nguồn: research/data/events_geopolitical.csv — 38 sự kiện 2020-2025 (R14)
            </p>
          </div>

          {/* Disclaimer */}
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-xs text-yellow-800">
            ⚠️ {result.disclaimer || BACKTEST_DISCLAIMER}
          </div>
        </div>
      )}
    </div>
  );
}
