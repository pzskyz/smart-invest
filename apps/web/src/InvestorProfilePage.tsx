import { useEffect, useState } from "react";
import type { InvestorProfileResponse } from "@smart-invest/shared";
import { investorApi, type InvestorQuestion, type QuestionsResponse } from "./investorProfileApi.js";
import { Card, Notice, PageHeader } from "./ui";
import { QuestionStep, ReviewStep } from "./investor/WizardSteps";
import ResultView from "./investor/ProfileResult";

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
      <PageHeader title="Hồ sơ nhà đầu tư của TÔI" />

      {mode === "loading" && <p className="text-sm text-ink-muted">Đang tải…</p>}
      {error ? (
        <Notice tone="caution" role="alert" title="Lỗi:">
          {error}
        </Notice>
      ) : null}
      {notice && (
        <p role="status" className="rounded-control bg-raised px-3 py-2 text-ink">
          {notice}
        </p>
      )}

      {mode === "wizard" && questions && qs.length > 0 && (
        <Card aria-label="Bảng hỏi" className="space-y-4 p-4">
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
            <button className="text-xs text-ink-muted underline" onClick={() => setMode("result")}>
              Huỷ sửa, quay lại hồ sơ hiện tại
            </button>
          )}
        </Card>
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
          className="rounded-lg border border-caution-line bg-caution-panel p-3 text-sm text-caution"
          data-testid="profile-disclaimer"
        >
          ⚠️ {profile?.disclaimer ?? questions.disclaimer}
        </p>
      )}
    </div>
  );
}
