import { useEffect, useState } from "react";
import { API_BASE_URL, http, getStoredUser } from "./api.js";
import { Card, Disclaimer, Notice, PageHeader } from "./ui";
import StressSection, { type StressResponse } from "./xray/StressSection";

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
  if (score >= 70) return "bg-raised text-ink";
  if (score >= 40) return "bg-caution-panel/60 text-caution";
  return "bg-caution-panel text-caution";
}

function scoreTextClass(score: number): string {
  if (score >= 70) return "text-ink";
  if (score >= 40) return "text-caution";
  return "text-caution";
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
      <PageHeader title="Rủi ro của TÔI — X-Ray phân bổ" />

      {loading && <p className="text-sm text-ink-muted">Đang tải…</p>}
      {error ? (
        <Notice tone="caution" role="alert" title="Lỗi:">
          {error}
        </Notice>
      ) : null}

      {isEmpty && (
        <p className="text-sm text-ink-subtle" data-testid="xray-empty">
          Chưa có tài sản để phân tích — thêm tài sản ở trang Tài sản.
        </p>
      )}

      {xray && !isEmpty && (
        <>
          {/* DiversificationScore nổi bật */}
          <Card className="p-6" data-testid="xray-score-card">
            <p className="text-sm text-ink-muted">Điểm phân tán rủi ro (100 = đều 5 trụ)</p>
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
            <p className="mt-2 text-xs text-ink-subtle">
              Tổng danh mục: {FORMAT_VND.format(xray.totalAmount)}
            </p>
            {xray.valuationBasisLabel && (
              <p className="mt-1 text-xs text-ink-subtle" data-testid="xray-basis">
                {xray.valuationBasisLabel}
              </p>
            )}
            {xray.warnings && xray.warnings.length > 0 && (
              <p className="mt-1 text-xs text-caution" data-testid="xray-currency-warnings">
                ⚠️ {xray.warnings.length} khoản có tiền tệ ngoài danh sách hỗ trợ (tạm suy theo loại tài sản):{" "}
                {xray.warnings.map((w) => w.itemName).join(", ")}.
              </p>
            )}
          </Card>

          {/* Bảng byFactor */}
          <Card className="p-4">
            <h2 className="mb-3 text-lg font-semibold">Exposure theo trụ rủi ro</h2>
            <table className="w-full text-sm" data-testid="xray-table">
              <thead className="text-left text-ink-muted">
                <tr>
                  <th className="py-2">Trụ</th>
                  <th className="py-2 text-right">Exposure</th>
                  <th className="py-2 text-right">Giá trị tương đương</th>
                </tr>
              </thead>
              <tbody>
                {xray.byFactor.map((f) => (
                  <tr key={f.factor} className="border-t border-line">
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
          </Card>

          {/* Overlap warnings — message TỪ response */}
          {xray.overlapWarnings.length > 0 && (
            <Card className="p-4">
              <h2 className="mb-3 text-lg font-semibold">Cảnh báo chồng lấn</h2>
              <ul className="space-y-2">
                {xray.overlapWarnings.map((w) => (
                  <li
                    key={w.factor}
                    className="rounded bg-caution-panel px-3 py-2 text-sm text-caution"
                    data-testid="xray-warning"
                  >
                    {w.message}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {/* Disclaimer RENDER TỪ response (KHÔNG hardcode nội dung) */}
          <Disclaimer className="text-sm" data-testid="xray-disclaimer">
            {xray.disclaimer}
          </Disclaimer>
        </>
      )}
      {/* B3-N28 — G3 phần 2: Stress test theo trụ GRI (API B3-N27).
          Lỗi API → ẩn section, không phá trang X-Ray. */}
      {stress?.scenarios && stress.scenarios.length > 0 ? (
        <StressSection stress={stress} />
      ) : null}
      {/* stressError / scenarios rỗng → ẩn section (không render gì) */}
    </div>
  );
}
