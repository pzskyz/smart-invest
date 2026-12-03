import { useEffect, useState } from "react";
import { API_BASE_URL, http, getStoredUser } from "./api.js";

// ── B3-N26 — G2 phần 2: trang X-Ray "Rủi ro của TÔI" ──────────
// Dùng GET /api/risk-xray (B3-N25). KHÔNG khuyến nghị mua/bán — chỉ mô tả
// mức độ tập trung rủi ro (nghiệp vụ hào phòng). Disclaimer RENDER TỪ
// response (KHÔNG hardcode nội dung).

interface FactorExposure {
  factor: string;
  exposure: number;
  amountEquivalent: number;
}

interface OverlapWarning {
  factor: string;
  exposure: number;
  message: string;
}

interface StressScenario {
  pillar: string;
  currentScore: number;
  stressedScore: number;
  portfolioImpact: number;
  empirical: boolean;
  message: string;
}

interface StressResponse {
  scenarios: StressScenario[];
  pillarScores: { market: number; macro: number; sentiment: number };
  disclaimer: string;
  valuationBasisLabel?: string;
}

interface XrayResponse {
  totalAmount: number;
  byFactor: FactorExposure[];
  overlapWarnings: OverlapWarning[];
  diversificationScore: number;
  disclaimer: string;
  /** Bản chất giá trị (vốn đã bỏ vào) + khoản có tiền tệ ngoài danh sách — render từ response */
  valuationBasisLabel?: string;
  warnings?: Array<{ itemId: number; itemName: string; storedCurrency: string | null; usedCurrency: string }>;
}

const FORMAT_VND = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

function scoreBadgeClass(score: number): string {
  if (score >= 70) return "bg-emerald-900/60 text-emerald-300";
  if (score >= 40) return "bg-amber-900/60 text-amber-300";
  return "bg-rose-900/60 text-rose-300";
}

function scoreTextClass(score: number): string {
  if (score >= 70) return "text-emerald-300";
  if (score >= 40) return "text-amber-300";
  return "text-rose-300";
}

const FACTOR_LABELS: Record<string, string> = {
  market: "Thị trường",
  macro: "Vĩ mô",
  sentiment: "Tâm lý",
  geopolitical: "Địa chính trị",
  credit: "Tín dụng",
};

export default function XrayPage() {
  const [xray, setXray] = useState<XrayResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  // B3-N28 — G3 phần 2: stress test (API B3-N27). Lỗi → stressError ẩn section.
  const [stress, setStress] = useState<StressResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Route bắt buộc userId (400 nếu thiếu) — trước đây trang gọi không kèm userId nên luôn lỗi.
    const user = getStoredUser();
    const xrayQuery = user ? `?userId=${encodeURIComponent(user.userId)}` : "";
    http<XrayResponse>(`${API_BASE_URL}/api/risk-xray${xrayQuery}`)
      .then((d) => {
        if (!cancelled) setXray(d);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    if (!user) return; // chưa login — ẩn section stress
    http<StressResponse>(`${API_BASE_URL}/api/stress-test?userId=${encodeURIComponent(user.userId)}`)
      .then((d) => {
        if (!cancelled) setStress(d);
      })
      .catch(() => {
        // CSV thiếu / lỗi nguồn / 401 (http đã clearAuth) → ẩn section stress,
        // không phá trang X-Ray
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const isEmpty = xray !== null && xray.totalAmount === 0;

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4">
      <h1 className="text-2xl font-bold">Rủi ro của TÔI — X-Ray phân bổ</h1>

      {loading && <p className="text-sm text-slate-400">Đang tải…</p>}
      {error && (
        <p className="rounded bg-rose-900/40 px-3 py-2 text-rose-300">Lỗi: {error}</p>
      )}

      {isEmpty && (
        <p className="text-sm text-slate-500" data-testid="xray-empty">
          Chưa có tài sản để phân tích — thêm tài sản ở trang Tài sản.
        </p>
      )}

      {xray && !isEmpty && (
        <>
          {/* DiversificationScore nổi bật */}
          <div className="rounded-lg bg-slate-900 p-6" data-testid="xray-score-card">
            <p className="text-sm text-slate-400">Điểm phân tán rủi ro (100 = đều 5 trụ)</p>
            <p className={`mt-1 text-5xl font-bold ${scoreTextClass(xray.diversificationScore)}`}>
              {xray.diversificationScore}
            </p>
            <span
              className={`mt-2 inline-block rounded px-2 py-0.5 text-xs font-medium ${scoreBadgeClass(xray.diversificationScore)}`}
              data-testid="xray-score-badge"
            >
              {xray.diversificationScore >= 70
                ? "Phân tán tốt"
                : xray.diversificationScore >= 40
                  ? "Tập trung trung bình"
                  : "Tập trung cao"}
            </span>
            <p className="mt-2 text-xs text-slate-500">
              Tổng danh mục: {FORMAT_VND.format(xray.totalAmount)}
            </p>
            {xray.valuationBasisLabel && (
              <p className="mt-1 text-xs text-slate-500" data-testid="xray-basis">
                {xray.valuationBasisLabel}
              </p>
            )}
            {xray.warnings && xray.warnings.length > 0 && (
              <p className="mt-1 text-xs text-amber-300" data-testid="xray-currency-warnings">
                ⚠️ {xray.warnings.length} khoản có tiền tệ ngoài danh sách hỗ trợ (tạm suy theo loại tài sản):{" "}
                {xray.warnings.map((w) => w.itemName).join(", ")}.
              </p>
            )}
          </div>

          {/* Bảng byFactor */}
          <div className="rounded-lg bg-slate-900 p-4">
            <h2 className="mb-3 text-lg font-semibold">Exposure theo trụ rủi ro</h2>
            <table className="w-full text-sm" data-testid="xray-table">
              <thead className="text-left text-slate-400">
                <tr>
                  <th className="py-2">Trụ</th>
                  <th className="py-2 text-right">Exposure</th>
                  <th className="py-2 text-right">Giá trị tương đương</th>
                </tr>
              </thead>
              <tbody>
                {xray.byFactor.map((f) => (
                  <tr key={f.factor} className="border-t border-slate-800">
                    <td className="py-2">{FACTOR_LABELS[f.factor] ?? f.factor}</td>
                    <td className="py-2 text-right tabular-nums">
                      {(f.exposure * 100).toFixed(1)}%
                    </td>
                    <td className="py-2 text-right tabular-nums">
                      {FORMAT_VND.format(f.amountEquivalent)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Overlap warnings — message TỪ response */}
          {xray.overlapWarnings.length > 0 && (
            <div className="rounded-lg bg-slate-900 p-4">
              <h2 className="mb-3 text-lg font-semibold">Cảnh báo chồng lấn</h2>
              <ul className="space-y-2">
                {xray.overlapWarnings.map((w) => (
                  <li
                    key={w.factor}
                    className="rounded bg-amber-900/30 px-3 py-2 text-sm text-amber-200"
                    data-testid="xray-warning"
                  >
                    {w.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Disclaimer RENDER TỪ response (KHÔNG hardcode nội dung) */}
          <div
            className="rounded-lg border border-amber-700/50 bg-amber-900/30 p-4 text-sm text-amber-200"
            data-testid="xray-disclaimer"
          >
            ⚠️ {xray.disclaimer}
          </div>
        </>
      )}
      {/* B3-N28 — G3 phần 2: Stress test theo trụ GRI (API B3-N27).
          Lỗi API → ẩn section, không phá trang X-Ray. */}
      {stress?.scenarios && stress.scenarios.length > 0 && (
        <div className="rounded-lg bg-slate-900 p-6" data-testid="stress-section">
          <p className="text-sm text-slate-400">Stress test theo trụ GRI</p>
          <p className="mt-1 text-xs text-slate-500">
            Kịch bản: mỗi trụ lên 70 (mức RED sát ngưỡng) — danh mục dự kiến
            ảnh hưởng bao nhiêu (mô phỏng conservative).
          </p>
          {stress.valuationBasisLabel && (
            <p className="mt-1 text-xs text-slate-500" data-testid="stress-basis">
              Tỷ trọng tính trên giá trị: {stress.valuationBasisLabel}
            </p>
          )}
          <table className="mt-3 w-full text-sm" data-testid="stress-table">
            <thead className="text-left text-slate-400">
              <tr>
                <th className="py-2">Trụ</th>
                <th className="py-2 text-right">Điểm</th>
                <th className="py-2 text-right">Kịch bản</th>
                <th className="py-2 text-right">Ảnh hưởng</th>
              </tr>
            </thead>
            <tbody>
              {stress.scenarios.map((s) => (
                <tr key={s.pillar} className="border-t border-slate-800">
                  <td className="py-2 capitalize">{s.pillar}</td>
                  <td className="py-2 text-right tabular-nums">
                    {s.currentScore.toFixed(1)} → {s.stressedScore}
                  </td>
                  <td
                    className={`py-2 text-right font-medium tabular-nums ${
                      s.portfolioImpact * 100 <= -10
                        ? "text-rose-300"
                        : s.portfolioImpact * 100 <= -5
                          ? "text-amber-300"
                          : "text-slate-300"
                    }`}
                    data-testid={`stress-impact-${s.pillar}`}
                  >
                    {(s.portfolioImpact * 100).toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {stress.scenarios.map((s) => (
            <p key={`${s.pillar}-msg`} className="mt-2 text-xs text-slate-500">
              {s.message}
            </p>
          ))}
          {/* Disclaimer render TỪ response — KHÔNG hardcode */}
          <p className="mt-3 text-xs text-slate-500" data-testid="stress-disclaimer">
            {stress.disclaimer}
          </p>
        </div>
      )}
      {/* stressError / scenarios rỗng → ẩn section (không render gì) */}
    </div>
  );
}
