import { useState, useCallback, useEffect } from "react";
import { API_BASE_URL, http } from "./api.js";
import type { GoalResult } from "@smart-invest/shared";
import { Notice, PageHeader } from "./ui";
import GoalResults, { type AssetOption } from "./goal/GoalResults";
import LifeStagePanel, { type LifeStageResult } from "./goal/LifeStagePanel";
import GoalForm from "./goal/GoalForm";

// ── Asset class options (cùng bộ với Model Lab) ──────────────

const ASSET_OPTIONS: AssetOption[] = [
  { assetClass: "securities", label: "Cổ phiếu VN (VN-Index)", ticker: "VNINDEX" },
  { assetClass: "vn30", label: "VN30", ticker: "VN30" },
  { assetClass: "gold", label: "Vàng (GC=F)", ticker: "GC=F" },
  { assetClass: "sp500", label: "S&P 500", ticker: "^GSPC" },
  { assetClass: "btc", label: "Bitcoin", ticker: "BTC-USD" },
  { assetClass: "usdvnd", label: "USD/VND", ticker: "USDVND=X" },
];

// ── Helpers ──────────────────────────────────────────────────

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
  const [lsResult, setLsResult] = useState<LifeStageResult | null>(null);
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
      const d = await http<LifeStageResult>(`${API_BASE_URL}/api/life-stage?${qs.toString()}`);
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
      <PageHeader title="Goal Planner — Mô phỏng xác suất" />

      {/* ── Hành trình sống (B3-N40 — N7 p2) ── */}
      <LifeStagePanel
        age={lsAge}
        dependents={lsDependents}
        onAgeChange={setLsAge}
        onDependentsChange={setLsDependents}
        onFetch={() => void fetchLifeStage()}
        loading={lsLoading}
        error={lsError}
        result={lsResult}
        onUseGoal={applyLifeStageGoal}
      />

      {/* ── Form ── */}
      <GoalForm
        targetType={targetType}
        onTargetTypeChange={setTargetType}
        targetAmount={targetAmount}
        onTargetAmountChange={setTargetAmount}
        targetReturn={targetReturn}
        onTargetReturnChange={setTargetReturn}
        horizonYears={horizonYears}
        onHorizonYearsChange={setHorizonYears}
        maxDrawdownTolerance={maxDrawdownTolerance}
        onMaxDrawdownToleranceChange={setMaxDrawdownTolerance}
        initialCapital={initialCapital}
        onInitialCapitalChange={setInitialCapital}
        monthlyContribution={monthlyContribution}
        onMonthlyContributionChange={setMonthlyContribution}
        selectedClasses={selectedClasses}
        onToggleClass={toggleClass}
        currentGri={currentGri}
        onCurrentGriChange={setCurrentGri}
        griSnapshot={griSnapshot}
        assetOptions={ASSET_OPTIONS}
        onRun={runSimulation}
        loading={loading}
        appliedNote={lsAppliedNote}
      />

      {/* ── Error ── */}
      {error ? (
        <Notice tone="caution" role="alert" title="Lỗi:">
          {error}
        </Notice>
      ) : null}

      {/* ── Results ── */}
      {result && successPct !== null && (
        <GoalResults
          result={result}
          successPct={successPct}
          griApplied={griApplied}
          assetOptions={ASSET_OPTIONS}
        />
      )}
    </div>
  );
}
