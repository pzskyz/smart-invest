import type { MyAllocationResponse } from "@smart-invest/shared";
import { Card } from "../ui";
import { ContextSection, Metric, NotInvestableNote } from "./AllocationParts";
import WhySection from "./WhySection";
import AllocationGapSection from "../AllocationGapSection";

const pct = (x: number): string => (x * 100).toFixed(1) + "%";
const pp = (x: number): string => x.toFixed(1) + "%";

/** Sharpe — null khi không biến động (Sharpe không áp dụng). */
function Sharpe({ value }: { value: number | null }) {
  if (value === null) {
    const SHARPE_NULL_TIP = "không biến động — Sharpe không áp dụng";
    return (
      <span title={SHARPE_NULL_TIP} aria-label={SHARPE_NULL_TIP} className="cursor-help">
        —
      </span>
    );
  }
  return <>{value.toFixed(2)}</>;
}

export default function Allocation({ d, openAll, onToggleAll }: { d: MyAllocationResponse; openAll: boolean; onToggleAll: () => void }) {
  const t = d.template;
  const tilt = d.tilt;
  const weightOf = (ac: string): number | undefined => t.weights.find((w) => w.assetClass === ac)?.weight;
  const adjustedOf = (ac: string): number | undefined => tilt.adjustedWeights.find((w) => w.assetClass === ac)?.weight;

  return (
    <>
      {/* Hồ sơ */}
      <Card className="p-6" data-testid="allocation-profile">
        <p className="text-sm text-ink-muted">Bậc hồ sơ của bạn</p>
        <p className="mt-1 text-3xl font-bold text-ink">{d.profile.band.label}</p>
        <p className="mt-1 text-sm text-ink-muted">
          Tổng điểm {d.profile.score} · Mẫu phân bổ: <span className="text-ink">{t.name}</span>
        </p>
        <a className="mt-2 inline-block text-sm text-accent underline" href="#/profile">
          Xem / sửa hồ sơ
        </a>
        <a className="mt-2 ml-4 inline-block text-sm text-accent underline" href="#/channels" data-testid="allocation-channels-link">
          Xem đặc tính từng loại kênh
        </a>
      </Card>

      {/* Template J2 */}
      <Card className="p-4">
        <h2 className="mb-1 text-lg font-semibold">Dải phân bổ theo loại tài sản</h2>
        <p className="mb-3 text-xs text-ink-muted">
          Tỷ trọng giữa dải là trung điểm của dải, sau khi loại lớp bị ràng buộc và chuẩn hoá tổng về 100%.
        </p>
        <table className="w-full text-sm" data-testid="allocation-table">
          <thead className="text-left text-ink-muted">
            <tr>
              <th className="py-1">Loại tài sản</th>
              <th className="py-1 text-right">Dải</th>
              <th className="py-1 text-right">Tỷ trọng giữa dải</th>
              <th className="py-1 pl-3" aria-hidden="true" />
            </tr>
          </thead>
          <tbody>
            {t.ranges
              .filter((r) => r.max > 0)
              .map((r) => {
              const w = weightOf(r.assetClass);
              const excluded = d.excludedClasses.includes(r.assetClass);
              return (
                <tr key={r.assetClass} className="border-t border-line" data-testid={`row-${r.assetClass}`}>
                  <td className="py-1.5">{r.label}</td>
                  <td className="py-1.5 text-right tabular-nums">
                    {r.min}–{r.max}%
                  </td>
                  <td className="py-1.5 text-right tabular-nums">
                    {excluded || w === undefined ? <span className="text-ink-subtle">Bị loại</span> : pp(w)}
                  </td>
                  <td className="w-40 py-1.5 pl-3">
                    <div className="h-2 rounded bg-raised">
                      <div className="h-2 rounded bg-accent" style={{ width: `${Math.min(100, w ?? 0)}%` }} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <NotInvestableNote ranges={t.ranges} />
        {d.excludedClasses.length > 0 && (
          <div className="mt-3 rounded bg-raised p-3 text-sm" data-testid="allocation-excluded">
            Lớp bị loại do ràng buộc của bạn:{" "}
            {d.excludedClasses.map((ac) => t.ranges.find((r) => r.assetClass === ac)?.label ?? ac).join(", ")}.
          </div>
        )}
        {d.constraintNotes.map((n) => (
          <p key={n} className="mt-2 text-xs text-ink-muted">
            {n}
          </p>
        ))}
      </Card>

      {/* Backtest */}
      <Card className="p-4">
        <h2 className="mb-1 text-lg font-semibold">Chỉ số backtest của mẫu này</h2>
        <p className="mb-3 text-xs text-ink-muted">
          {t.period.startDate} → {t.period.endDate}
        </p>
        <p
          className="mb-3 rounded bg-caution-panel px-3 py-2 text-sm font-medium text-caution"
          data-testid="allocation-past-label"
        >
          {t.pastLabel}
        </p>
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-5" data-testid="allocation-metrics">
          <Metric label="CAGR" value={pct(t.metrics.cagr)} />
          <Metric label="Biến động" value={pct(t.metrics.volatility)} />
          <Metric label="Sụt giảm tối đa" value={pct(t.metrics.maxDrawdown)} />
          <Metric label="Sharpe" value={<Sharpe value={t.metrics.sharpe} />} />
          <Metric
            label="Hồi phục"
            value={t.metrics.recoveryDays === null ? "chưa hồi phục" : `${t.metrics.recoveryDays} phiên`}
          />
        </dl>
        <h3 className="mb-1 mt-4 text-sm font-semibold text-ink">Từng loại tài sản (100% một loại, cùng giai đoạn)</h3>
        <table className="w-full text-sm" data-testid="allocation-perclass">
          <thead className="text-left text-ink-muted">
            <tr>
              <th className="py-1">Loại</th>
              <th className="py-1 text-right">CAGR</th>
              <th className="py-1 text-right">Biến động</th>
              <th className="py-1 text-right">Sụt giảm tối đa</th>
              <th className="py-1 text-right">Sharpe</th>
            </tr>
          </thead>
          <tbody>
            {t.perClass.map((c) => (
              <tr key={c.assetClass} className="border-t border-line">
                <td className="py-1">{c.label}</td>
                <td className="py-1 text-right tabular-nums">{pct(c.metrics.cagr)}</td>
                <td className="py-1 text-right tabular-nums">{pct(c.metrics.volatility)}</td>
                <td className="py-1 text-right tabular-nums">{pct(c.metrics.maxDrawdown)}</td>
                <td className="py-1 text-right tabular-nums">
                  <Sharpe value={c.metrics.sharpe} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {/* Giả định / giới hạn */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="p-4" data-testid="allocation-assumptions">
          <h2 className="mb-2 text-lg font-semibold">Giả định</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-ink">
            {t.assumptions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </Card>
        <Card className="p-4" data-testid="allocation-limitations">
          <h2 className="mb-2 text-lg font-semibold">Giới hạn</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-ink">
            {t.limitations.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Nghiêng GRI */}
      <Card className="p-4" data-testid="allocation-tilt">
        <h2 className="mb-2 text-lg font-semibold">Nghiêng theo GRI</h2>
        <p className="text-sm text-ink-muted" data-testid="allocation-gri">
          {tilt.gri.value === null
            ? "Chưa có dữ liệu GRI."
            : `GRI hiện tại ${tilt.gri.value.toFixed(1)}${tilt.gri.bandLabel ? ` (${tilt.gri.bandLabel})` : ""}${
                tilt.gri.date ? ` · phiên ${tilt.gri.date}` : ""
              }`}
          {tilt.gri.stale && " "}
          {tilt.gri.stale && (
            <span className="ml-2 rounded bg-caution-panel px-2 py-0.5 text-xs text-caution">dữ liệu cũ</span>
          )}
        </p>
        {!tilt.enabled ? (
          <p className="mt-2 rounded bg-raised p-3 text-sm" data-testid="tilt-off">
            Đã tắt nghiêng theo GRI — phân bổ giữ nguyên mẫu gốc. Bật lại ở trang{" "}
            <a className="text-accent underline" href="#/profile">
              Hồ sơ
            </a>
            .
          </p>
        ) : !tilt.applied ? (
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink" data-testid="tilt-not-applied">
            {tilt.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        ) : (
          <>
            <table className="mt-3 w-full text-sm" data-testid="tilt-table">
              <thead className="text-left text-ink-muted">
                <tr>
                  <th className="py-1">Loại tài sản</th>
                  <th className="py-1 text-right">Trước</th>
                  <th className="py-1 text-right">Sau</th>
                  <th className="py-1 text-right">Điều chỉnh</th>
                </tr>
              </thead>
              <tbody>
                {tilt.originalWeights.map((w) => {
                  const adj = tilt.adjustments.find((a) => a.assetClass === w.assetClass);
                  return (
                    <tr key={w.assetClass} className="border-t border-line">
                      <td className="py-1">{w.label}</td>
                      <td className="py-1 text-right tabular-nums">{pp(w.weight)}</td>
                      <td className="py-1 text-right tabular-nums">{pp(adjustedOf(w.assetClass) ?? w.weight)}</td>
                      <td className="py-1 text-right tabular-nums">
                        {adj ? `${adj.delta > 0 ? "+" : ""}${adj.delta} điểm %` : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <ul className="mt-3 space-y-2 text-sm" data-testid="tilt-reasons">
              {tilt.adjustments.map((a) => (
                <li key={a.assetClass} className="rounded bg-raised px-3 py-2 text-ink">
                  <span className="font-medium">{a.label}:</span> {a.reason}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-ink-muted" data-testid="tilt-compare">
              Backtest cùng giai đoạn — không nghiêng: CAGR {pct(tilt.backtestWithout.cagr)}, sụt giảm tối đa{" "}
              {pct(tilt.backtestWithout.maxDrawdown)}, Sharpe <Sharpe value={tilt.backtestWithout.sharpe} />. Có nghiêng:
              CAGR {pct(tilt.backtestWith.cagr)}, sụt giảm tối đa {pct(tilt.backtestWith.maxDrawdown)}, Sharpe{" "}
              <Sharpe value={tilt.backtestWith.sharpe} />. {t.pastLabel}
            </p>
          </>
        )}
      </Card>

      {d.context && <ContextSection d={d} />}

      {/* J4 — so với tài sản hiện có */}
      <AllocationGapSection />

      {/* Vì sao */}
      <WhySection why={d.why} openAll={openAll} onToggleAll={onToggleAll} />
    </>
  );
}
