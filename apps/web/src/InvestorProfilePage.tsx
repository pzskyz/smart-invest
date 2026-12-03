import { useEffect, useState } from "react";
import type { InvestorProfileResponse } from "@smart-invest/shared";
import { investorApi, type InvestorQuestion, type QuestionsResponse } from "./investorProfileApi.js";

// ── J5b — Trang #/profile: bảng hỏi 10 câu (wizard) + xem/sửa/xoá hồ sơ nhà đầu tư ──
// Câu hỏi RENDER TỪ GET /api/investor-profile/questions (không hardcode). Chỉ mô tả
// hồ sơ tự đánh giá — không tên sản phẩm, không lời khuyên giao dịch.

type Mode = "loading" | "wizard" | "result";

export default function InvestorProfilePage() {
  const [mode, setMode] = useState<Mode>("loading");
  const [questions, setQuestions] = useState<QuestionsResponse | null>(null);
  const [profile, setProfile] = useState<InvestorProfileResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // wizard
  const [step, setStep] = useState(0); // 0..n-1 = câu hỏi, n = xem lại
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [tilt, setTilt] = useState(false);
  const [saving, setSaving] = useState(false);

  // xoá 2 bước
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([investorApi.questions(), investorApi.getProfile()])
      .then(([q, p]) => {
        if (cancelled) return;
        setQuestions(q);
        setProfile(p);
        setMode(p ? "result" : "wizard");
      })
      .catch((e) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : String(e));
        setMode("wizard");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const qs: InvestorQuestion[] = questions?.questions ?? [];
  const reviewStep = qs.length;

  function startEdit() {
    setAnswers(profile ? { ...profile.answers } : {});
    setTilt(profile?.griTiltEnabled ?? false);
    setStep(0);
    setNotice(null);
    setMode("wizard");
  }

  async function submit() {
    setSaving(true);
    setError(null);
    try {
      const saved = await investorApi.saveProfile({ answers, griTiltEnabled: tilt });
      setProfile(saved);
      setMode("result");
      setNotice("Đã lưu hồ sơ.");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  async function toggleTilt() {
    if (!profile) return;
    setError(null);
    try {
      const saved = await investorApi.saveProfile({
        answers: profile.answers,
        constraints: profile.constraints,
        griTiltEnabled: !profile.griTiltEnabled,
      });
      setProfile(saved);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function toggleContext() {
    if (!profile) return;
    setError(null);
    try {
      const saved = await investorApi.saveProfile({
        answers: profile.answers,
        constraints: profile.constraints,
        contextTiltEnabled: !profile.contextTiltEnabled,
      });
      setProfile(saved);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function doDelete() {
    setDeleting(true);
    setError(null);
    try {
      await investorApi.deleteProfile();
      setProfile(null);
      setConfirmingDelete(false);
      setAnswers({});
      setStep(0);
      setTilt(true);
      setMode("wizard");
      setNotice("Đã xoá hồ sơ và đáp án của bạn.");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4">
      <h1 className="text-2xl font-bold">Hồ sơ nhà đầu tư của TÔI</h1>

      {mode === "loading" && <p className="text-sm text-slate-400">Đang tải…</p>}
      {error && (
        <p role="alert" className="rounded bg-rose-900 px-3 py-2 text-rose-300">
          Lỗi: {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded bg-emerald-900 px-3 py-2 text-emerald-300">
          {notice}
        </p>
      )}

      {mode === "wizard" && questions && qs.length > 0 && (
        <section aria-label="Bảng hỏi" className="space-y-4 rounded-lg bg-slate-900 text-slate-100 p-4">
          {step < reviewStep ? (
            <QuestionStep
              q={qs[step]!}
              index={step}
              total={qs.length}
              value={answers[qs[step]!.id]}
              onPick={(optionId) => setAnswers((a) => ({ ...a, [qs[step]!.id]: optionId }))}
              onBack={step > 0 ? () => setStep(step - 1) : undefined}
              onNext={() => setStep(step + 1)}
            />
          ) : (
            <ReviewStep
              qs={qs}
              answers={answers}
              tilt={tilt}
              saving={saving}
              onTilt={setTilt}
              onEdit={(i) => setStep(i)}
              onBack={() => setStep(reviewStep - 1)}
              onSubmit={submit}
            />
          )}
          {profile && (
            <button className="text-xs text-slate-400 underline" onClick={() => setMode("result")}>
              Huỷ sửa, quay lại hồ sơ hiện tại
            </button>
          )}
        </section>
      )}

      {mode === "result" && profile && questions && (
        <ResultView
          profile={profile}
          qs={qs}
          confirmingDelete={confirmingDelete}
          deleting={deleting}
          onEdit={startEdit}
          onToggleTilt={toggleTilt}
          onToggleContext={toggleContext}
          onAskDelete={() => setConfirmingDelete(true)}
          onCancelDelete={() => setConfirmingDelete(false)}
          onConfirmDelete={doDelete}
        />
      )}

      {questions && (
        <p
          className="rounded-lg border border-amber-700/50 bg-amber-900 p-3 text-sm text-amber-200"
          data-testid="profile-disclaimer"
        >
          ⚠️ {profile?.disclaimer ?? questions.disclaimer}
        </p>
      )}
    </div>
  );
}

function QuestionStep(props: {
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
      <p className="text-xs text-slate-400" data-testid="wizard-progress">
        Câu {index + 1}/{total}
      </p>
      <div
        className="mt-1 h-1 w-full rounded bg-slate-800"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={index + 1}
      >
        <div className="h-1 rounded bg-emerald-500" style={{ width: `${((index + 1) / total) * 100}%` }} />
      </div>
      <fieldset className="mt-4">
        <legend className="text-lg font-semibold">{q.question}</legend>
        <div className="mt-3 space-y-2" role="radiogroup" aria-label={q.short}>
          {q.options.map((o) => (
            <label
              key={o.id}
              className={`flex cursor-pointer items-center gap-2 rounded border px-3 py-2 text-sm ${
                value === o.id ? "border-emerald-500 bg-emerald-900" : "border-slate-700 hover:bg-slate-800"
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
          <button className="rounded bg-slate-800 px-3 py-1.5 text-sm hover:bg-slate-700" onClick={props.onBack}>
            Quay lại
          </button>
        )}
        <button
          className="rounded bg-emerald-600 px-3 py-1.5 text-sm font-medium disabled:opacity-40"
          disabled={value === undefined}
          onClick={props.onNext}
        >
          {index + 1 === total ? "Xem lại" : "Tiếp"}
        </button>
      </div>
    </div>
  );
}

function ReviewStep(props: {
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
      <ul className="mt-3 divide-y divide-slate-800 text-sm" data-testid="review-list">
        {props.qs.map((q, i) => {
          const opt = q.options.find((o) => o.id === props.answers[q.id]);
          return (
            <li key={q.id} className="flex items-start justify-between gap-3 py-2">
              <div>
                <p className="text-slate-400">{q.short}</p>
                <p>{opt?.label ?? "— chưa chọn —"}</p>
              </div>
              <button className="shrink-0 text-xs text-emerald-400 underline" onClick={() => props.onEdit(i)}>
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
        <button className="rounded bg-slate-800 px-3 py-1.5 text-sm hover:bg-slate-700" onClick={props.onBack}>
          Quay lại
        </button>
        <button
          className="rounded bg-emerald-600 px-3 py-1.5 text-sm font-medium disabled:opacity-40"
          disabled={!complete || props.saving}
          onClick={props.onSubmit}
        >
          {props.saving ? "Đang lưu…" : "Lưu hồ sơ"}
        </button>
      </div>
    </div>
  );
}

function ResultView(props: {
  profile: InvestorProfileResponse;
  qs: InvestorQuestion[];
  confirmingDelete: boolean;
  deleting: boolean;
  onEdit: () => void;
  onToggleTilt: () => void;
  onToggleContext: () => void;
  onAskDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}) {
  const { profile, qs } = props;
  return (
    <section aria-label="Hồ sơ hiện tại" className="space-y-4">
      <div className="rounded-lg bg-slate-900 text-slate-100 p-6" data-testid="profile-result">
        <p className="text-sm text-slate-400">Bậc hồ sơ theo tự đánh giá</p>
        <p className="mt-1 text-4xl font-bold text-emerald-300" data-testid="profile-band">
          {profile.band.label}
        </p>
        <p className="mt-2 text-sm text-slate-400">
          Tổng điểm <span className="font-semibold text-slate-200">{profile.score}</span> — nằm trong dải{" "}
          {profile.scoreRange.min}–{profile.scoreRange.max} của bậc này.
        </p>
        {profile.constraints.length > 0 && (
          <p className="mt-2 text-sm text-slate-300" data-testid="profile-constraints">
            Ràng buộc đã ghi nhận: {profile.constraints.join("; ")}
          </p>
        )}
        <p className="mt-3 text-sm">
          <a className="text-emerald-400 underline" href="#/my-allocation">
            Xem phân bổ của TÔI →
          </a>
        </p>
      </div>

      <div className="rounded-lg bg-slate-900 text-slate-100 p-4">
        <h2 className="mb-2 text-lg font-semibold">Điểm từng câu</h2>
        <table className="w-full text-sm" data-testid="score-table">
          <thead className="text-left text-slate-400">
            <tr>
              <th className="py-1">Câu hỏi</th>
              <th className="py-1">Bạn chọn</th>
              <th className="py-1 text-right">Điểm</th>
            </tr>
          </thead>
          <tbody>
            {qs.map((q) => {
              const opt = q.options.find((o) => o.id === profile.answers[q.id]);
              return (
                <tr key={q.id} className="border-t border-slate-800">
                  <td className="py-1.5 pr-2 text-slate-400">{q.short}</td>
                  <td className="py-1.5 pr-2">{opt?.label ?? "—"}</td>
                  <td className="py-1.5 text-right tabular-nums">{opt?.score ?? "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between rounded-lg bg-slate-900 text-slate-100 p-4">
        <div>
          <p className="font-medium">Nghiêng theo GRI</p>
          <p className="text-xs text-slate-400">
            Khi bật, phân bổ của bạn được điều chỉnh theo mức rủi ro toàn cầu hiện tại (có lý do cho từng điều chỉnh).
          </p>
        </div>
        <button
          role="switch"
          aria-checked={profile.griTiltEnabled}
          aria-label="Nghiêng theo GRI"
          onClick={props.onToggleTilt}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
            profile.griTiltEnabled ? "bg-emerald-600" : "bg-slate-700"
          }`}
        >
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${
              profile.griTiltEnabled ? "left-5" : "left-0.5"
            }`}
          />
        </button>
      </div>

      <div className="flex items-center justify-between rounded-lg bg-slate-900 text-slate-100 p-4">
        <div>
          <p className="font-medium">Áp chỉ báo bối cảnh</p>
          <p className="text-xs text-slate-400">
            Khi bật, VIX &gt; 25 / VN-Index dưới trung bình 200 phiên / USD-VND tăng &gt; 2% trong 6 tháng sẽ dịch tối đa 5 điểm % mỗi chỉ báo, luôn trong dải bậc của bạn.
          </p>
        </div>
        <button
          role="switch"
          aria-checked={profile.contextTiltEnabled ?? false}
          aria-label="Áp chỉ báo bối cảnh"
          onClick={props.onToggleContext}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
            profile.contextTiltEnabled ? "bg-emerald-600" : "bg-slate-700"
          }`}
        >
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${
              profile.contextTiltEnabled ? "left-5" : "left-0.5"
            }`}
          />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button className="rounded bg-slate-800 px-3 py-1.5 text-sm hover:bg-slate-700" onClick={props.onEdit}>
          Sửa hồ sơ
        </button>
        {!props.confirmingDelete ? (
          <button
            className="rounded bg-rose-900 px-3 py-1.5 text-sm text-rose-200 hover:bg-rose-900"
            onClick={props.onAskDelete}
          >
            Xoá hồ sơ
          </button>
        ) : (
          <div
            role="alertdialog"
            aria-label="Xác nhận xoá hồ sơ"
            className="flex flex-wrap items-center gap-2 rounded border border-rose-700 bg-rose-950 px-3 py-2 text-sm"
          >
            <span>Xoá hồ sơ và toàn bộ đáp án của bạn? Không thể hoàn tác.</span>
            <button
              className="rounded bg-rose-600 px-3 py-1 font-medium disabled:opacity-40"
              disabled={props.deleting}
              onClick={props.onConfirmDelete}
            >
              {props.deleting ? "Đang xoá…" : "Xác nhận xoá"}
            </button>
            <button className="rounded bg-slate-800 px-3 py-1" onClick={props.onCancelDelete}>
              Huỷ
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
