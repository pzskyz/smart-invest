import { Card } from "../ui";

export interface StressScenario {
  pillar: string;
  currentScore: number;
  stressedScore: number;
  portfolioImpact: number;
  empirical: boolean;
  message: string;
}

export interface StressResponse {
  scenarios: StressScenario[];
  pillarScores: { market: number; macro: number; sentiment: number };
  disclaimer: string;
  valuationBasisLabel?: string;
}

export interface StressSectionProps {
  stress: StressResponse;
}

/**
 * StressSection — B3-N28 G3 phần 2: stress test theo trụ GRI (API B3-N27).
 * Tách từ XrayPage.tsx ở si-ui-4 để file gọn.
 *
 * Ảnh hưởng danh mục: số âm = token caution, số không âm = màu trung tính —
 * KHÔNG dùng đỏ/xanh lá để ám chỉ tốt-xấu (ký hiệu − nói sẵn chiều).
 */
export default function StressSection({ stress }: StressSectionProps) {
  return (
    <Card className="p-6" data-testid="stress-section">
      <p className="text-sm text-ink-muted">Stress test theo trụ GRI</p>
      <p className="mt-1 text-xs text-ink-subtle">
        Kịch bản: mỗi trụ lên 70 (mức RED sát ngưỡng) — danh mục dự kiến ảnh hưởng bao nhiêu (mô phỏng
        conservative).
      </p>
      {stress.valuationBasisLabel ? (
        <p className="mt-1 text-xs text-ink-subtle" data-testid="stress-basis">
          Tỷ trọng tính trên giá trị: {stress.valuationBasisLabel}
        </p>
      ) : null}
      <table className="mt-3 w-full text-sm" data-testid="stress-table">
        <thead className="text-left text-ink-muted">
          <tr>
            <th className="py-2">Trụ</th>
            <th className="py-2 text-right">Điểm</th>
            <th className="py-2 text-right">Kịch bản</th>
            <th className="py-2 text-right">Ảnh hưởng</th>
          </tr>
        </thead>
        <tbody>
          {stress.scenarios.map((s) => (
            <tr key={s.pillar} className="border-t border-line">
              <td className="py-2 capitalize">{s.pillar}</td>
              <td className="py-2 text-right tabular-nums">
                {s.currentScore.toFixed(1)} → {s.stressedScore}
              </td>
              <td
                className={`py-2 text-right font-medium tabular-nums ${
                  s.portfolioImpact * 100 <= -10 ? "text-caution" : "text-ink"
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
        <p key={`${s.pillar}-msg`} className="mt-2 text-xs text-ink-subtle">
          {s.message}
        </p>
      ))}
      {/* Disclaimer render TỪ response — KHÔNG hardcode */}
      <p className="mt-3 text-xs text-ink-subtle" data-testid="stress-disclaimer">
        {stress.disclaimer}
      </p>
    </Card>
  );
}
