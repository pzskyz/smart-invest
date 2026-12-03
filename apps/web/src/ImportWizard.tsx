import { useState } from "react";
import { API_BASE_URL, http, getAuthHeaders, getStoredUser } from "./api.js";
import type { AssetGroup } from "./api.js";

// B3-N31 — I1 phần 3: UI wizard "Nhập liệu 1 ngày" 3 bước.
// Bước 1: chọn nguồn SSI/TCBS/VNDirect/Template + dán CSV (hoặc chọn file đọc client-side).
// Bước 2: POST /api/import/preview → bảng transactions + errors (dòng lỗi tô đỏ)
//         + meta.assumptions hiển thị (CẦN XÁC MINH cho user).
// Bước 3: chọn group (API nhóm có sẵn) → POST /api/import/commit → kết quả
//         imported/skipped/errors + link về Dashboard.
// Lỗi API (400/413/404) → hiển thị body.error, không crash (http() + ErrorBoundary).
// KHÔNG tự khuyến nghị — chỉ mô tả.
// B3-N36 — I2 phần 2: option nguồn "Template điền tay" (source='template') —
// engine parser template B3-N35 (packages/backtest, SUPPORTED_SOURCES đã có
// 'template') tự nhận TSV/CSV; wizard chỉ thêm option + hiển thị mẫu.

type BrokerSource = "ssi" | "tcbs" | "vndirect" | "template";
type WizardStep = 1 | 2 | 3;

interface ParsedTx {
  type: string;
  qty: number;
  price: number;
  fee: number;
  date: string;
  note: string;
}

interface ParseError {
  line: number;
  reason: string;
}

interface ImportMeta {
  source: string;
  totalLines: number;
  okLines: number;
  errorLines: number;
  assumptions: string[];
}

interface PreviewResponse {
  preview: ParsedTx[];
  errors: ParseError[];
  meta: ImportMeta;
  disclaimer: string;
}

interface CommitResponse {
  imported: number;
  skipped: number;
  errorLines: number;
  disclaimer: string;
}

const SOURCES: Array<{ id: BrokerSource; label: string }> = [
  { id: "ssi", label: "SSI (iBoard)" },
  { id: "tcbs", label: "TCBS (iInvest)" },
  { id: "vndirect", label: "VNDirect" },
  { id: "template", label: "Template điền tay" },
];

// Mẫu template điền tay (B3-N36) — hardcode khớp hằng số TEMPLATE_CSV của
// packages/backtest/src/import-parser.ts (B3-N35, đã đối chiếu shape thật):
// cùng header + 3 dòng ví dụ mua/bán/cổ tức. apps/web không import
// @smart-invest/backtest để tránh kéo cả engine backtest vào bundle web —
// test khẳng định chuỗi này khớp đúng shape engine.
const TEMPLATE_SAMPLE = [
  "Ngày,Loại,Mã,Số lượng,Giá,Phí",
  "01/12/2026,mua,VCB,100,88000,15000",
  "05/12/2026,bán,VCB,50,92000,8000",
  "20/12/2026,cổ tức,VCB,,120000,",
].join("\n");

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
      const data = await http<AssetGroup[]>(
        `${API_BASE_URL}/api/asset-groups?userId=${encodeURIComponent(user.userId)}`,
      );
      setGroups(data);
      if (data.length > 0) setGroupId(String(data[0].id));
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
      <h1 className="text-2xl font-bold">Nhập dữ liệu danh mục</h1>

      {/* Progress steps */}
      <div className="flex items-center gap-2 text-sm" data-testid="wizard-steps">
        {(["Chọn file", "Preview", "Commit"] as const).map((label, i) => (
          <span
            key={label}
            className={`rounded px-2 py-1 ${
              step === i + 1
                ? "bg-emerald-600 text-white"
                : step > i + 1
                  ? "bg-emerald-900 text-emerald-300"
                  : "bg-slate-800 text-slate-400"
            }`}
          >
            {i + 1}. {label}
          </span>
        ))}
      </div>

      {/* Bước 1: chọn nguồn + CSV */}
      {step === 1 && (
        <div className="rounded-lg bg-slate-900 p-4" data-testid="step1">
          <label className="mb-1 block text-sm font-medium text-slate-300">
            Nguồn:
            <select
              value={source}
              onChange={(e) => setSource(e.target.value as BrokerSource)}
              className="ml-2 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-slate-100"
              data-testid="source-select"
            >
              {SOURCES.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </label>
          {/* B3-N36: template điền tay — hiển thị mẫu cho user copy về điền */}
          {source === "template" && (
            <div
              className="mt-3 rounded border border-slate-700 bg-slate-800/60 p-3"
              data-testid="template-sample"
            >
              <p className="text-sm font-medium text-slate-300">
                Mẫu template điền tay — copy về Numbers/Excel/Google Sheets rồi điền:
              </p>
              <pre className="mt-2 overflow-x-auto font-mono text-xs text-slate-100">
                {TEMPLATE_SAMPLE}
              </pre>
              <ul className="mt-2 space-y-1 text-xs text-slate-400">
                <li>• Loại: mua / bán / cổ tức / phí.</li>
                <li>• Ngày dd/mm/yyyy. Cổ tức/phí điền giá trị vào cột Giá, bỏ trống Số lượng và Phí.</li>
                <li>• Dán lại TSV từ spreadsheet giữ nguyên cũng ăn (không cần chuyển CSV phẩy).</li>
              </ul>
              <button
                onClick={() => setCsv(TEMPLATE_SAMPLE)}
                className="mt-2 rounded bg-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-600"
                data-testid="btn-fill-sample"
              >
                Điền mẫu thử
              </button>
            </div>
          )}
          <label className="mt-3 mb-1 block text-sm font-medium text-slate-300">
            {source === "template"
              ? "Dán template đã điền (TSV từ spreadsheet hoặc CSV phẩy):"
              : "Dán nội dung CSV (hoặc chọn file):"}
          </label>
          <textarea
            value={csv}
            onChange={(e) => setCsv(e.target.value)}
            rows={8}
            className="w-full rounded border border-slate-700 bg-slate-800 p-2 font-mono text-xs text-slate-100"
            placeholder={
              source === "template"
                ? "Dán template đã điền — giữ nguyên TSV nếu dán từ spreadsheet..."
                : "Dán CSV xuất từ CTCK..."
            }
            data-testid="csv-input"
          />
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0])}
            className="mt-2 text-sm text-slate-400"
            data-testid="csv-file"
          />
          <button
            onClick={doPreview}
            disabled={loading || !csv.trim()}
            className="mt-3 rounded bg-emerald-600 px-4 py-2 text-sm text-white hover:bg-emerald-700 disabled:opacity-50"
            data-testid="btn-preview"
          >
            {loading ? "Đang parse…" : "Preview"}
          </button>
          {error && <p className="mt-2 text-sm text-rose-300" role="alert">{error}</p>}
        </div>
      )}

      {/* Bước 2: preview */}
      {step === 2 && preview && (
        <div className="rounded-lg bg-slate-900 p-4" data-testid="step2">
          <h2 className="text-lg font-semibold">Preview — kiểm tra trước khi ghi</h2>
          <p className="mt-1 text-xs text-slate-500" data-testid="import-meta">
            Nguồn: {preview.meta.source} · OK: {preview.meta.okLines} · Lỗi:{" "}
            {preview.meta.errorLines}
          </p>

          {/* Assumptions từ meta — CẦN XÁC MINH cho user (AC4) */}
          {preview.meta.assumptions.map((a) => (
            <p
              key={a}
              className="mt-2 rounded border border-amber-700/50 bg-amber-900/30 px-3 py-2 text-xs text-amber-200"
              data-testid="import-assumptions"
            >
              ⚠️ {a}
            </p>
          ))}

          {/* Bảng transactions */}
          {preview.preview.length > 0 && (
            <table className="mt-3 w-full text-sm" data-testid="preview-table">
              <thead className="text-left text-slate-400">
                <tr>
                  <th className="py-1">Loại</th>
                  <th className="py-1 text-right">Qty</th>
                  <th className="py-1 text-right">Giá</th>
                  <th className="py-1 text-right">Phí</th>
                  <th className="py-1">Ngày</th>
                </tr>
              </thead>
              <tbody>
                {preview.preview.map((tx, i) => (
                  <tr key={i} className="border-t border-slate-800">
                    <td className="py-1">{tx.type}</td>
                    <td className="py-1 text-right tabular-nums">{tx.qty}</td>
                    <td className="py-1 text-right tabular-nums">{tx.price}</td>
                    <td className="py-1 text-right tabular-nums">{tx.fee}</td>
                    <td className="py-1">{tx.date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* Errors theo dòng (AC2) — dòng lỗi tô đỏ */}
          {preview.errors.length > 0 && (
            <div className="mt-3 rounded bg-rose-900/30 p-3" data-testid="import-errors">
              <p className="text-sm font-medium text-rose-300">
                {preview.errors.length} dòng lỗi (skip, không dừng file):
              </p>
              <ul className="mt-1 space-y-1 text-xs text-rose-200">
                {preview.errors.map((e, i) => (
                  <li key={i} className="text-rose-300">
                    Dòng {e.line}: {e.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-3 flex gap-3">
            <button
              onClick={() => setStep(1)}
              className="rounded bg-slate-700 px-4 py-2 text-sm text-slate-200 hover:bg-slate-600"
            >
              ← Sửa lại
            </button>
            <button
              onClick={gotoStep3}
              className="rounded bg-emerald-600 px-4 py-2 text-sm text-white hover:bg-emerald-700"
              data-testid="btn-goto-step3"
            >
              Tiếp → Chọn nhóm &amp; Commit
            </button>
          </div>
        </div>
      )}

      {/* Bước 3: commit */}
      {step === 3 && preview && !commitResult && (
        <div className="rounded-lg bg-slate-900 p-4" data-testid="step3">
          <h2 className="text-lg font-semibold">Chọn nhóm &amp; xác nhận import</h2>
          <label className="mt-3 mb-1 block text-sm font-medium text-slate-300">
            Nhóm tài sản:
            <select
              value={groupId}
              onChange={(e) => setGroupId(e.target.value)}
              className="ml-2 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-slate-100"
              data-testid="group-select"
            >
              {groups.length === 0 && <option value="">(Không có nhóm — tạo ở trang Tài sản)</option>}
              {groups.map((g) => (
                <option key={g.id} value={String(g.id)}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <p className="mt-2 text-xs text-slate-500">
            Sẽ import {preview.preview.length} giao dịch vào nhóm đã chọn
            (groupId {groupId || "—"} thuộc user của bạn — API kiểm tra scope).
          </p>
          <div className="mt-3 flex gap-3">
            <button
              onClick={() => setStep(2)}
              className="rounded bg-slate-700 px-4 py-2 text-sm text-slate-200 hover:bg-slate-600"
            >
              ← Quay lại preview
            </button>
            <button
              onClick={doCommit}
              disabled={loading || !groupId}
              className="rounded bg-emerald-600 px-4 py-2 text-sm text-white hover:bg-emerald-700 disabled:opacity-50"
              data-testid="btn-commit"
            >
              {loading ? "Đang import…" : "Xác nhận import"}
            </button>
          </div>
          {error && <p className="mt-2 text-sm text-rose-300" role="alert">{error}</p>}
        </div>
      )}

      {/* Kết quả commit */}
      {step === 3 && commitResult && (
        <div className="rounded-lg bg-slate-900 p-4" data-testid="commit-result">
          <h2 className="text-lg font-semibold text-emerald-300">Import hoàn tất</h2>
          <p className="mt-2 text-sm text-slate-300" data-testid="commit-summary">
            Imported: {commitResult.imported} · Skipped: {commitResult.skipped} ·
            Lỗi dòng: {commitResult.errorLines}
          </p>
          <p className="mt-2 text-xs text-slate-500">{commitResult.disclaimer}</p>
          <a
            href="#/dashboard"
            className="mt-3 inline-block rounded bg-emerald-600 px-4 py-2 text-sm text-white hover:bg-emerald-700"
          >
            → Xem Dashboard
          </a>
        </div>
      )}
    </div>
  );
}
