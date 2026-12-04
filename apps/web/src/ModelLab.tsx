import { useState, useCallback } from "react";
import { API_BASE_URL, http } from "./api.js";
import { Notice, PageHeader } from "./ui";
import ModelResults, { formatPct } from "./modellab/ModelResults";
import ModelForm from "./modellab/ModelForm";
import type { Allocation, BacktestRunResponse } from "@smart-invest/shared";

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

      const data = await http<BacktestRunResponse>(`${API_BASE_URL}/api/backtest/run`, {
        method: "POST",
        body: JSON.stringify({ models }),
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [selectedAssets, weights, startDate, endDate, rebalance, benchmark, initialCapital, comparePresets]);

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-6">
      <PageHeader title="Model Lab — Backtest" />

      {/* ── Form ── */}
      <ModelForm
        assetOptions={ASSET_OPTIONS}
        selectedAssets={selectedAssets}
        onToggleAsset={handleAssetToggle}
        weights={weights}
        onWeightChange={handleWeightChange}
        formatPct={formatPct}
        startDate={startDate}
        onStartDateChange={setStartDate}
        endDate={endDate}
        onEndDateChange={setEndDate}
        rebalance={rebalance}
        onRebalanceChange={setRebalance}
        benchmarkOptions={BENCHMARK_OPTIONS}
        benchmark={benchmark}
        onBenchmarkChange={setBenchmark}
        initialCapital={initialCapital}
        onInitialCapitalChange={setInitialCapital}
        comparePresets={comparePresets}
        onComparePresetsChange={setComparePresets}
        onRun={runBacktest}
        loading={loading}
      />

      {/* ── Error ── */}
      {error ? (
        <Notice tone="caution" role="alert" title="Lỗi:">
          {error}
        </Notice>
      ) : null}

      {/* ── Results ── */}
      {result && <ModelResults result={result} />}
    </div>
  );
}
