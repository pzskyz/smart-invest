import { useState } from "react";
import { API_BASE_URL, api, http, getAuthHeaders, getStoredUser } from "./api.js";
import { PageHeader } from "./ui";
import CommitResult from "./import/CommitResult";
import Step1Source from "./import/Step1Source";
import Step2Preview from "./import/Step2Preview";
import Step3Commit from "./import/Step3Commit";
import {
  type AssetGroup,
  type BrokerSource,
  type CommitResponse,
  type PreviewResponse,
  type WizardStep,
} from "./import/types";

// B3-N31 — I1 phần 3: UI wizard "Nhập liệu 1 ngày" 3 bước.
// Bước 1: chọn nguồn SSI/TCBS/VNDirect/Template + dán CSV (hoặc chọn file đọc client-side).
// Bước 2: POST /api/import/preview → bảng transactions + errors (dòng lỗi tô cảnh báo)
//         + meta.assumptions hiển thị (CẦN XÁC MINH cho user).
// Bước 3: chọn group (API nhóm có sẵn) → POST /api/import/commit → kết quả
//         imported/skipped/errors + link về Dashboard.
// Lỗi API (400/413/404) → hiển thị body.error, không crash (http() + ErrorBoundary).
// KHÔNG tự khuyến nghị — chỉ mô tả.
// B3-N36 — I2 phần 2: option nguồn "Template điền tay" (source='template') —
// engine parser template B3-N35 (packages/backtest, SUPPORTED_SOURCES đã có
// 'template') tự nhận TSV/CSV; wizard chỉ thêm option + hiển thị mẫu.
//
// si-ui-4: các bước tách sang file riêng (import/*) để file này gọn.

export default function ImportWizard() {
  const [step, setStep] = useState<WizardStep>(1);
  const [source, setSource] = useState<BrokerSource>("ssi");
  const [csv, setCsv] = useState("");
  const [groupId, setGroupId] = useState<string>("");
  const [groups, setGroups] = useState<AssetGroup[]>([]);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [commitResult, setCommitResult] = useState<CommitResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const user = getStoredUser();

  const readFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => setCsv(String(reader.result ?? ""));
    reader.readAsText(file, "utf-8");
  };

  const doPreview = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await http<PreviewResponse>(
        `${API_BASE_URL}/api/import/preview`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", ...getAuthHeaders() },
          body: JSON.stringify({ source, csv }),
        },
      );
      setPreview(data);
      setStep(2);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  const loadGroups = async () => {
    if (!user) return;
    try {
      // si-assets-1 (D1): đảm bảo có bộ nhóm định sẵn (user mới chưa vào trang Tài sản
      // lần nào vẫn có nhóm để chọn). CSV CTCK là chứng khoán → chọn sẵn nhóm "Chứng khoán".
      const data = await api.ensureAssetGroups();
      setGroups(data);
      const securities = data.find((g) => g.classCode === "securities") ?? data[0];
      if (securities) setGroupId(String(securities.id));
    } catch {
      // lỗi load group — user vẫn nhập tay
    }
  };

  const gotoStep3 = () => {
    setStep(3);
    void loadGroups();
  };

  const doCommit = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const data = await http<CommitResponse>(
        `${API_BASE_URL}/api/import/commit`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", ...getAuthHeaders() },
          body: JSON.stringify({
            source,
            csv,
            userId: user.userId,
            groupId: Number(groupId),
          }),
        },
      );
      setCommitResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4">
      <PageHeader title="Nhập dữ liệu danh mục" />

      {/* Progress steps */}
      <div className="flex items-center gap-2 text-sm" data-testid="wizard-steps">
        {(["Chọn file", "Preview", "Commit"] as const).map((label, i) => (
          <span
            key={label}
            className={`rounded px-2 py-1 ${
              step === i + 1
                ? "bg-accent-solid text-on-accent"
                : step > i + 1
                  ? "bg-raised text-ink"
                  : "bg-raised text-ink-muted"
            }`}
          >
            {i + 1}. {label}
          </span>
        ))}
      </div>

      {/* Bước 1: chọn nguồn + CSV */}
      {step === 1 ? (
        <Step1Source
          source={source}
          onSourceChange={setSource}
          csv={csv}
          onCsvChange={setCsv}
          onFile={readFile}
          onPreview={() => void doPreview()}
          loading={loading}
          error={error}
        />
      ) : null}

      {/* Bước 2: preview */}
      {step === 2 && preview ? (
        <Step2Preview preview={preview} onBack={() => setStep(1)} onNext={gotoStep3} />
      ) : null}

      {/* Bước 3: commit */}
      {step === 3 && preview && !commitResult ? (
        <Step3Commit
          txCount={preview.preview.length}
          groups={groups}
          groupId={groupId}
          onGroupChange={setGroupId}
          onBack={() => setStep(2)}
          onCommit={() => void doCommit()}
          loading={loading}
          error={error}
        />
      ) : null}

      {/* Kết quả commit */}
      {step === 3 && commitResult ? <CommitResult result={commitResult} /> : null}
    </div>
  );
}
