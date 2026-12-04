import type { InvestorQuestion } from "../investorProfileApi.js";
import { Button } from "../ui";

export function QuestionStep(props: {
  q: InvestorQuestion;
  index: number;
  total: number;
  value: string | undefined;
  onPick: (optionId: string) => void;
  onBack?: () => void;
  onNext: () => void;
}) {
  const { q, index, total, value } = props;
  return (
    <div>
      <p className="text-xs text-ink-muted" data-testid="wizard-progress">
        Câu {index + 1}/{total}
      </p>
      <div
        className="mt-1 h-1 w-full rounded bg-raised"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={index + 1}
      >
        <div className="h-1 rounded bg-accent-strong" style={{ width: `${((index + 1) / total) * 100}%` }} />
      </div>
      <fieldset className="mt-4">
        <legend className="text-lg font-semibold">{q.question}</legend>
        <div className="mt-3 space-y-2" role="radiogroup" aria-label={q.short}>
          {q.options.map((o) => (
            <label
              key={o.id}
              className={`flex cursor-pointer items-center gap-2 rounded border px-3 py-2 text-sm ${
                value === o.id ? "border-accent bg-accent-strong/20" : "border-line-strong hover:bg-raised"
              }`}
            >
              <input
                type="radio"
                name={q.id}
                value={o.id}
                checked={value === o.id}
                onChange={() => props.onPick(o.id)}
              />
              <span>{o.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-4 flex gap-2">
        {props.onBack && (
          <Button variant="secondary" size="sm" onClick={props.onBack}>
            Quay lại
          </Button>
        )}
        <button
          className="rounded-control bg-accent-strong px-3 py-1.5 text-sm font-medium text-accent-ink disabled:opacity-40"
          disabled={value === undefined}
          onClick={props.onNext}
        >
          {index + 1 === total ? "Xem lại" : "Tiếp"}
        </button>
      </div>
    </div>
  );
}

export function ReviewStep(props: {
  qs: InvestorQuestion[];
  answers: Record<string, string>;
  tilt: boolean;
  saving: boolean;
  onTilt: (v: boolean) => void;
  onEdit: (i: number) => void;
  onBack: () => void;
  onSubmit: () => void;
}) {
  const complete = props.qs.every((q) => props.answers[q.id] !== undefined);
  return (
    <div>
      <h2 className="text-lg font-semibold">Xem lại câu trả lời</h2>
      <ul className="mt-3 divide-y divide-line text-sm" data-testid="review-list">
        {props.qs.map((q, i) => {
          const opt = q.options.find((o) => o.id === props.answers[q.id]);
          return (
            <li key={q.id} className="flex items-start justify-between gap-3 py-2">
              <div>
                <p className="text-ink-muted">{q.short}</p>
                <p>{opt?.label ?? "— chưa chọn —"}</p>
              </div>
              <button className="shrink-0 text-xs text-accent underline" onClick={() => props.onEdit(i)}>
                Sửa câu {i + 1}
              </button>
            </li>
          );
        })}
      </ul>
      <label className="mt-4 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={props.tilt} onChange={(e) => props.onTilt(e.target.checked)} />
        Nghiêng phân bổ theo GRI (có thể đổi sau)
      </label>
      <div className="mt-4 flex gap-2">
        <button className="rounded bg-raised px-3 py-1.5 text-sm hover:bg-raised-hover" onClick={props.onBack}>
          Quay lại
        </button>
        <button
          className="rounded-control bg-accent-strong px-3 py-1.5 text-sm font-medium text-accent-ink disabled:opacity-40"
          disabled={!complete || props.saving}
          onClick={props.onSubmit}
        >
          {props.saving ? "Đang lưu…" : "Lưu hồ sơ"}
        </button>
      </div>
    </div>
  );
}
