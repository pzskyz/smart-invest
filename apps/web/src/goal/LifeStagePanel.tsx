import { Button, Card, Input } from "../ui";

export interface LifeStageResult {
  currentAge: number;
  current: { id: string; label: string; ageRange: [number, number] } | null;
  upcoming: Array<{ id: string; label: string; ageRange: [number, number] }>;
  passed: Array<{ id: string; label: string; ageRange: [number, number] }>;
  goals: Array<{ targetType: string; horizonYears: number; note: string }>;
  disclaimer: string;
  source: string;
}

export interface LifeStagePanelProps {
  age: string;
  dependents: string;
  onAgeChange: (v: string) => void;
  onDependentsChange: (v: string) => void;
  onFetch: () => void;
  loading: boolean;
  error: string | null;
  result: LifeStageResult | null;
  /** Dùng mục tiêu gợi ý để điền form Goal Planner. */
  onUseGoal: (goal: { targetType: string; horizonYears: number; note: string }) => void;
}

/**
 * LifeStagePanel — khối "Hành trình sống" (B3-N40 — N7 p2): gợi ý mục tiêu
 * tài chính theo mốc sống VN — CHỈ mục tiêu, KHÔNG khuyến nghị sản phẩm
 * đầu tư. Tách từ GoalPlanner.tsx ở si-ui-3 để file gọn.
 */
export default function LifeStagePanel({
  age,
  dependents,
  onAgeChange,
  onDependentsChange,
  onFetch,
  loading,
  error,
  result,
  onUseGoal,
}: LifeStagePanelProps) {
  return (
    <Card className="space-y-3 p-4" data-testid="life-stage">
      <h2 className="text-lg font-semibold">Hành trình sống</h2>
      <p className="text-xs text-ink-subtle">
        Gợi ý mục tiêu tài chính theo mốc sống VN — chỉ mục tiêu, KHÔNG khuyến
        nghị sản phẩm đầu tư.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="number"
          min={0}
          max={120}
          placeholder="Tuổi của bạn"
          value={age}
          onChange={(e) => onAgeChange(e.target.value)}
          className="w-32"
          data-testid="ls-age-input"
        />
        <Input
          type="number"
          min={0}
          max={20}
          placeholder="Người phụ thuộc"
          value={dependents}
          onChange={(e) => onDependentsChange(e.target.value)}
          className="w-36"
          data-testid="ls-deps-input"
        />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onFetch}
          disabled={loading}
          data-testid="ls-fetch-btn"
        >
          {loading ? "Đang xem..." : "Xem hành trình"}
        </Button>
      </div>
      {error ? (
        <p className="text-sm text-caution" data-testid="ls-error">
          {error}
        </p>
      ) : null}
      {result && (
        <div className="space-y-3 text-sm" data-testid="ls-result">
          <p className="text-xs text-ink-subtle">{result.source}</p>
          <div className="grid gap-3 md:grid-cols-3">
            <Card className="p-2" data-testid="ls-current">
              <p className="font-medium text-ink">Đang đến</p>
              {result.current ? (
                <p>
                  {result.current.label} ({result.current.ageRange[0]}-
                  {result.current.ageRange[1]} tuổi)
                </p>
              ) : (
                <p className="text-ink-subtle">Không nằm trong mốc nào</p>
              )}
            </Card>
            <Card className="p-2" data-testid="ls-upcoming">
              <p className="font-medium text-accent">Sắp tới</p>
              {result.upcoming.length === 0 ? (
                <p className="text-ink-subtle">—</p>
              ) : (
                result.upcoming.slice(0, 3).map((s) => (
                  <p key={s.id}>
                    {s.label} ({s.ageRange[0]}-{s.ageRange[1]})
                  </p>
                ))
              )}
            </Card>
            <Card className="p-2" data-testid="ls-passed">
              <p className="font-medium text-ink-subtle">Đã qua</p>
              {result.passed.length === 0 ? (
                <p className="text-ink-subtle">—</p>
              ) : (
                result.passed.slice(0, 3).map((s) => (
                  <p key={s.id}>
                    {s.label} ({s.ageRange[0]}-{s.ageRange[1]})
                  </p>
                ))
              )}
            </Card>
          </div>
          {result.goals.length > 0 && (
            <div>
              <p className="font-medium mb-1">Mục tiêu gợi ý cho 5 năm tới</p>
              <ul className="space-y-1">
                {result.goals.map((g, i) => (
                  <li
                    key={`${g.targetType}-${i}`}
                    className="flex items-center justify-between rounded bg-raised px-2 py-1"
                  >
                    <span>
                      {g.note}{" "}
                      <span className="text-xs text-ink-muted">
                        ({g.targetType} · {g.horizonYears} năm)
                      </span>
                    </span>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => onUseGoal(g)}
                      data-testid={`ls-use-goal-${i}`}
                    >
                      Dùng mục tiêu này
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-xs text-caution" data-testid="ls-disclaimer">
            ⚠️ {result.disclaimer}
          </p>
        </div>
      )}
    </Card>
  );
}
