import { useState, useCallback, useEffect } from "react";
import { API_BASE_URL, http } from "./api.js";
import type { Allocation, GoalResult } from "@smart-invest/shared";

// ── Asset class options (cùng bộ với Model Lab) ──────────────

interface AssetOption {
  assetClass: string;
  label: string;
  ticker: string;
}

const ASSET_OPTIONS: AssetOption[] = [
  { assetClass: "securities", label: "Cổ phiếu VN (VN-Index)", ticker: "VNINDEX" },
  { assetClass: "vn30", label: "VN30", ticker: "VN30" },
  { assetClass: "gold", label: "Vàng (GC=F)", ticker: "GC=F" },
  { assetClass: "sp500", label: "S&P 500", ticker: "^GSPC" },
  { assetClass: "btc", label: "Bitcoin", ticker: "BTC-USD" },
  { assetClass: "usdvnd", label: "USD/VND", ticker: "USDVND=X" },
];

// ── Helpers ──────────────────────────────────────────────────

function formatVndCompact(v: number): string {
  if (Math.abs(v) >= 1e9) return `${(v / 1e9).toFixed(2)} tỷ`;
  if (Math.abs(v) >= 1e6) return `${(v / 1e6).toFixed(1)} tr`;
  if (Math.abs(v) >= 1e3) return `${(v / 1e3).toFixed(0)}K`;
  return v.toFixed(0);
}

// ── Component ────────────────────────────────────────────────

export default function GoalPlanner({ userId }: { userId?: string } = {}) {
  const [targetType, setTargetType] = useState<"amount" | "return">("amount");
  const [targetAmount, setTargetAmount] = useState("2000000000");
  const [targetReturn, setTargetReturn] = useState("10");
  const [horizonYears, setHorizonYears] = useState(5);
  const [maxDrawdownTolerance, setMaxDrawdownTolerance] = useState(30);
  const [initialCapital, setInitialCapital] = useState("500000000");
  const [monthlyContribution, setMonthlyContribution] = useState("5000000");
  const [selectedClasses, setSelectedClasses] = useState<string[]>(["securities", "gold"]);
  const [currentGri, setCurrentGri] = useState("");
  const [griSnapshot, setGriSnapshot] = useState<{ date: string; gri: number } | null>(null);
  const [result, setResult] = useState<GoalResult | null>(null);
  // B3-N40: Hành trình sống — gợi ý mục tiêu theo mốc sống (engine B3-N39)
  const [lsAge, setLsAge] = useState("");
  const [lsDependents, setLsDependents] = useState("0");
  const [lsResult, setLsResult] = useState<{
    currentAge: number;
    current: { id: string; label: string; ageRange: [number, number] } | null;
    upcoming: Array<{ id: string; label: string; ageRange: [number, number] }>;
    passed: Array<{ id: string; label: string; ageRange: [number, number] }>;
    goals: Array<{ targetType: string; horizonYears: number; note: string }>;
    disclaimer: string;
    source: string;
  } | null>(null);
  const [lsError, setLsError] = useState<string | null>(null);
  const [lsLoading, setLsLoading] = useState(false);
  const [lsAppliedNote, setLsAppliedNote] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // B3-N12: tự điền ô GRI từ /api/gri/current khi mở form — user vẫn sửa/xoá được
  useEffect(() => {
    let cancelled = false;
    http<{ gri: number | null; date?: string }>(`${API_BASE_URL}/api/gri/current`)
      .then((data) => {
        if (cancelled || data.gri === null || data.gri === undefined) return;
        setCurrentGri(String(Math.round(data.gri * 10) / 10));
        setGriSnapshot({ date: data.date ?? "", gri: data.gri });
      })
      .catch(() => {
        // endpoint lỗi/đoffline → bỏ qua, user nhập tay như cũ
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleClass = (assetClass: string) => {
    setSelectedClasses((prev) => {
      if (prev.includes(assetClass)) {
        const next = prev.filter((a) => a !== assetClass);
        return next.length === 0 ? prev : next;
      }
      return [...prev, assetClass];
    });
  };

  // B3-N40: gọi /api/life-stage — render từ response, KHÔNG hardcode data
  const fetchLifeStage = useCallback(async () => {
    const age = Number(lsAge);
    if (!Number.isInteger(age) || age < 0 || age > 120) {
      setLsError("Tuổi phải là số nguyên 0-120");
      return;
    }
    setLsLoading(true);
    setLsError(null);
    try {
      const deps = Number(lsDependents) || 0;
      const qs = new URLSearchParams({ age: String(age), dependents: String(deps) });
      if (userId) qs.set("userId", userId);
      const d = await http<{
        currentAge: number;
        current: { id: string; label: string; ageRange: [number, number] } | null;
        upcoming: Array<{ id: string; label: string; ageRange: [number, number] }>;
        passed: Array<{ id: string; label: string; ageRange: [number, number] }>;
        goals: Array<{ targetType: string; horizonYears: number; note: string }>;
        disclaimer: string;
        source: string;
      }>(`${API_BASE_URL}/api/life-stage?${qs.toString()}`);
      setLsResult(d);
    } catch (e) {
      setLsError(e instanceof Error ? e.message : String(e));
    } finally {
      setLsLoading(false);
    }
  }, [lsAge, lsDependents, userId]);

  // B3-N40: "Dùng mục tiêu này" — điền form Goal Planner sẵn có:
  // targetType 'amount' (giá trị đích) + horizonYears theo goal gợi ý
  const applyLifeStageGoal = useCallback((goal: { targetType: string; horizonYears: number; note: string }) => {
    setTargetType("amount");
    setHorizonYears(Math.min(30, Math.max(1, goal.horizonYears)));
    setLsAppliedNote(`Đã điền form từ mục tiêu: ${goal.note} (thời hạn ${goal.horizonYears} năm — chỉnh số tiền mục tiêu rồi mô phỏng)`);
  }, []);

  const runSimulation = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const assetMap: Record<string, string> = {};
      for (const ac of selectedClasses) {
        const opt = ASSET_OPTIONS.find((o) => o.assetClass === ac);
        if (opt) assetMap[ac] = opt.ticker;
      }

      const goal = {
        targetType,
        targetValue:
          targetType === "amount" ? Number(targetAmount) : Number(targetReturn) / 100,
        horizonYears,
        maxDrawdownTolerance: maxDrawdownTolerance / 100,
        initialCapital: Number(initialCapital),
        monthlyContribution: Number(monthlyContribution) || 0,
        assetMap,
        candidateAssetClasses: selectedClasses,
        ...(currentGri.trim() !== "" ? { currentGri: Number(currentGri) } : {}),
      };

      const data = await http<GoalResult>(`${API_BASE_URL}/api/goal-plan/run`, {
        method: "POST",
        body: JSON.stringify({ goal }),
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [targetType, targetAmount, targetReturn, horizonYears, maxDrawdownTolerance, initialCapital, monthlyContribution, selectedClasses, currentGri]);

  const successPct = result ? Math.round(result.successProbability * 100) : null;
  // Hệ số GRI hiển thị cạnh kết quả (griFactor = 1 + gri/100*0.5; drift = -gri/100*2%/năm)
  const griNum = Number(currentGri);
  const griApplied =
    currentGri.trim() !== "" && Number.isFinite(griNum) && griNum >= 0 && griNum <= 100
      ? {
          factor: 1 + (griNum / 100) * 0.5,
          drift: -(griNum / 100) * 2,
        }
      : null;

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-6">
      <h1 className="text-2xl font-bold">Goal Planner — Mô phỏng xác suất</h1>

      {/* ── Hành trình sống (B3-N40 — N7 p2) ── */}
      <div className="border rounded-lg p-4 space-y-3" data-testid="life-stage">
        <h2 className="text-lg font-semibold">Hành trình sống</h2>
        <p className="text-xs text-slate-500">
          Gợi ý mục tiêu tài chính theo mốc sống VN — chỉ mục tiêu, KHÔNG khuyến
          nghị sản phẩm đầu tư.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="number"
            min={0}
            max={120}
            placeholder="Tuổi của bạn"
            value={lsAge}
            onChange={(e) => setLsAge(e.target.value)}
            className="border rounded px-2 py-1 text-sm w-32"
            data-testid="ls-age-input"
          />
          <input
            type="number"
            min={0}
            max={20}
            placeholder="Người phụ thuộc"
            value={lsDependents}
            onChange={(e) => setLsDependents(e.target.value)}
            className="border rounded px-2 py-1 text-sm w-36"
            data-testid="ls-deps-input"
          />
          <button
            type="button"
            className="border rounded px-3 py-1 text-sm hover:bg-slate-100 disabled:opacity-50"
            onClick={() => void fetchLifeStage()}
            disabled={lsLoading}
            data-testid="ls-fetch-btn"
          >
            {lsLoading ? "Đang xem..." : "Xem hành trình"}
          </button>
        </div>
        {lsError && (
          <p className="text-sm text-rose-600" data-testid="ls-error">
            {lsError}
          </p>
        )}
        {lsResult && (
          <div className="space-y-3 text-sm" data-testid="ls-result">
            <p className="text-xs text-slate-500">{lsResult.source}</p>
            <div className="grid gap-3 md:grid-cols-3">
              <div className="border rounded p-2" data-testid="ls-current">
                <p className="font-medium text-emerald-700">Đang đến</p>
                {lsResult.current ? (
                  <p>
                    {lsResult.current.label} ({lsResult.current.ageRange[0]}-
                    {lsResult.current.ageRange[1]} tuổi)
                  </p>
                ) : (
                  <p className="text-slate-500">Không nằm trong mốc nào</p>
                )}
              </div>
              <div className="border rounded p-2" data-testid="ls-upcoming">
                <p className="font-medium text-sky-700">Sắp tới</p>
                {lsResult.upcoming.length === 0 ? (
                  <p className="text-slate-500">—</p>
                ) : (
                  lsResult.upcoming.slice(0, 3).map((s) => (
                    <p key={s.id}>
                      {s.label} ({s.ageRange[0]}-{s.ageRange[1]})
                    </p>
                  ))
                )}
              </div>
              <div className="border rounded p-2" data-testid="ls-passed">
                <p className="font-medium text-slate-600">Đã qua</p>
                {lsResult.passed.length === 0 ? (
                  <p className="text-slate-500">—</p>
                ) : (
                  lsResult.passed.slice(0, 3).map((s) => (
                    <p key={s.id}>
                      {s.label} ({s.ageRange[0]}-{s.ageRange[1]})
                    </p>
                  ))
                )}
              </div>
            </div>
            {lsResult.goals.length > 0 && (
              <div>
                <p className="font-medium mb-1">Mục tiêu gợi ý cho 5 năm tới</p>
                <ul className="space-y-1">
                  {lsResult.goals.map((g, i) => (
                    <li key={`${g.targetType}-${i}`} className="flex items-center justify-between rounded bg-slate-50 px-2 py-1">
                      <span>
                        {g.note}{" "}
                        <span className="text-xs text-slate-400">
                          ({g.targetType} · {g.horizonYears} năm)
                        </span>
                      </span>
                      <button
                        type="button"
                        className="border rounded px-2 py-0.5 text-xs hover:bg-slate-100"
                        onClick={() => applyLifeStageGoal(g)}
                        data-testid={`ls-use-goal-${i}`}
                      >
                        Dùng mục tiêu này
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="text-xs text-amber-600" data-testid="ls-disclaimer">
              ⚠️ {lsResult.disclaimer}
            </p>
          </div>
        )}
      </div>

      {/* ── Form ── */}
      <div className="border rounded-lg p-4 space-y-4">
        {lsAppliedNote && (
          <p className="text-xs text-emerald-700" data-testid="ls-applied-note">
            {lsAppliedNote}
          </p>
        )}
        {/* Dạng mục tiêu (Q05: cả 2 dạng) */}
        <div>
          <label className="block text-sm font-medium mb-1">Dạng mục tiêu</label>
          <select
            value={targetType}
            onChange={(e) => setTargetType(e.target.value as "amount" | "return")}
            className="border rounded px-2 py-1 text-sm"
          >
            <option value="amount">Số tiền cuối kỳ (VND)</option>
            <option value="return">% lợi nhuận mỗi năm</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">
            {targetType === "amount" ? "Số tiền mục tiêu (VND)" : "Mục tiêu % return/năm"}
          </label>
          <input
            type="number"
            value={targetType === "amount" ? targetAmount : targetReturn}
            onChange={(e) =>
              targetType === "amount"
                ? setTargetAmount(e.target.value)
                : setTargetReturn(e.target.value)
            }
            className="border rounded px-2 py-1 text-sm w-48"
          />
        </div>

        {/* Horizon slider */}
        <div>
          <label className="block text-sm font-medium mb-1">
            Thời hạn đầu tư: {horizonYears} năm
          </label>
          <input
            type="range"
            min="1"
            max="30"
            value={horizonYears}
            onChange={(e) => setHorizonYears(Number(e.target.value))}
            className="w-full"
          />
        </div>

        {/* Risk tolerance slider */}
        <div>
          <label className="block text-sm font-medium mb-1">
            Rủi ro tối đa chấp nhận (max drawdown): {maxDrawdownTolerance}%
          </label>
          <input
            type="range"
            min="5"
            max="50"
            value={maxDrawdownTolerance}
            onChange={(e) => setMaxDrawdownTolerance(Number(e.target.value))}
            className="w-full"
          />
        </div>

        {/* Capital + monthly contribution */}
        <div className="flex gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Vốn ban đầu (VND)</label>
            <input
              type="number"
              value={initialCapital}
              onChange={(e) => setInitialCapital(e.target.value)}
              className="border rounded px-2 py-1 text-sm w-40"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">
              Đóng góp hàng tháng (VND, tùy chọn)
            </label>
            <input
              type="number"
              value={monthlyContribution}
              onChange={(e) => setMonthlyContribution(e.target.value)}
              className="border rounded px-2 py-1 text-sm w-40"
            />
          </div>
        </div>

        {/* Candidate asset classes */}
        <div>
          <label className="block text-sm font-medium mb-2">
            Asset class có thể phân bổ (chọn ≥2)
          </label>
          <div className="flex flex-wrap gap-3">
            {ASSET_OPTIONS.map((opt) => (
              <label key={opt.assetClass} className="flex items-center gap-1 text-sm">
                <input
                  type="checkbox"
                  checked={selectedClasses.includes(opt.assetClass)}
                  onChange={() => toggleClass(opt.assetClass)}
                  className="rounded"
                />
                {opt.label}
              </label>
            ))}
          </div>
        </div>

        {/* GRI hiện tại (optional — B3-N11) */}
        <div>
          <label className="block text-sm font-medium mb-1">
            GRI hiện tại (0–100, để trống = bỏ qua)
          </label>
          <input
            type="number"
            min="0"
            max="100"
            value={currentGri}
            onChange={(e) => setCurrentGri(e.target.value)}
            placeholder="VD: 65"
            className="border rounded px-2 py-1 text-sm w-40"
          />
          {griSnapshot && (
            <p className="text-xs text-emerald-600 mt-1">
              GRI phiên {griSnapshot.date}: {griSnapshot.gri.toFixed(1)} (tự điền — có thể sửa)
            </p>
          )}
          <p className="text-xs text-slate-400 mt-1">
            GRI cao → volatility phóng đại + drift giảm → dải kết quả dẹt xuống.
          </p>
        </div>

        <button
          onClick={runSimulation}
          disabled={loading}
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50 text-sm"
        >
          {loading ? "Đang mô phỏng..." : "Chạy mô phỏng"}
        </button>
      </div>

      {/* ── Error ── */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
          Lỗi: {error}
        </div>
      )}

      {/* ── Results ── */}
      {result && successPct !== null && (
        <div className="space-y-4">
          {/* Success probability lớn — xanh/đỏ theo ngưỡng 50% */}
          <div className="border rounded-lg p-4 text-center">
            <p className="text-sm text-slate-500 mb-1">Xác suất đạt mục tiêu</p>
            <p
              className={`text-5xl font-bold tabular-nums ${
                successPct >= 50 ? "text-emerald-600" : "text-red-600"
              }`}
            >
              {successPct}%
            </p>
            <p className="text-xs text-slate-400 mt-1">
              ({result.scenarios} kịch bản Monte Carlo · max drawdown trung bình{" "}
              {(result.avgMaxDrawdown * 100).toFixed(1)}%)
            </p>
            {griApplied && (
              <p className="text-xs mt-2 rounded bg-amber-50 border border-amber-200 px-2 py-1 text-amber-800 inline-block">
                Điều chỉnh theo GRI: vol ×{griApplied.factor.toFixed(2)}, drift{" "}
                {griApplied.drift.toFixed(1)}%/năm
              </p>
            )}
          </div>

          {/* P10/P50/P90 */}
          <div className="border rounded-lg p-4">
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
          </div>

          {/* Suggested allocations */}
          <div className="border rounded-lg p-4">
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
                      {ASSET_OPTIONS.find((o) => o.assetClass === a.assetClass)?.label ?? a.assetClass}
                    </td>
                    <td className="py-2 text-right tabular-nums">
                      {(a.weight * 100).toFixed(0)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Disclaimer + nhãn "không phải dự đoán" (R13 khung pháp lý) */}
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-xs text-yellow-800">
            <p className="font-semibold">
              ⚠️ Mô phỏng xác suất dựa trên dữ liệu lịch sử — KHÔNG phải dự đoán hay cam kết.
            </p>
            <p className="mt-1">{result.disclaimer}</p>
          </div>
        </div>
      )}
    </div>
  );
}
