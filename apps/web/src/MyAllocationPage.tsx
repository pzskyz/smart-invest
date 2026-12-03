import { useEffect, useState } from "react";
import type { MyAllocationResponse } from "@smart-invest/shared";
import { investorApi } from "./investorProfileApi.js";
import AllocationGapSection from "./AllocationGapSection.js";

// ── J5b — Trang #/my-allocation: "Phân bổ của TÔI" theo hồ sơ nhà đầu tư ──
// Mọi con số/nhãn RENDER TỪ GET /api/my-allocation (J2 template + J3 nghiêng GRI).
// Chỉ nói về LOẠI tài sản. Không tên sản phẩm, không lời khuyên giao dịch.

const pct = (x: number): string => (x * 100).toFixed(1) + "%";
const pp = (x: number): string => x.toFixed(1) + "%";
const SHARPE_NULL_TIP = "không biến động — Sharpe không áp dụng";

function Sharpe({ value }: { value: number | null }) {
  if (value === null) {
    return (
      <span title={SHARPE_NULL_TIP} aria-label={SHARPE_NULL_TIP} className="cursor-help">
        —
      </span>
    );
  }
  return <>{value.toFixed(2)}</>;
}

const FALLBACK_DISCLAIMER = "Công cụ tự đánh giá tham khảo — KHÔNG phải tư vấn đầu tư.";

export default function MyAllocationPage() {
  const [data, setData] = useState<MyAllocationResponse | null>(null);
  const [noProfile, setNoProfile] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [openAll, setOpenAll] = useState(false);

  useEffect(() => {
    let cancelled = false;
    investorApi
      .myAllocation()
      .then((d) => {
        if (cancelled) return;
        if (d === null) setNoProfile(true);
        else setData(d);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4">
      <h1 className="text-2xl font-bold">Phân bổ của TÔI</h1>

      {loading && <p className="text-sm text-slate-400">Đang tải…</p>}
      {error && (
        <p role="alert" className="rounded bg-rose-900 px-3 py-2 text-rose-300">
          Lỗi: {error}
        </p>
      )}

      {noProfile && (
        <div className="rounded-lg bg-slate-900 text-slate-100 p-6" data-testid="allocation-no-profile">
          <p className="text-slate-300">Bạn chưa có hồ sơ nhà đầu tư, vì vậy chưa tính được phân bổ.</p>
          <a
            href="#/profile"
            className="mt-3 inline-block rounded bg-emerald-600 px-4 py-2 text-sm font-medium"
          >
            Làm bảng hỏi 10 câu
          </a>
        </div>
      )}

      {data && <Allocation d={data} openAll={openAll} onToggleAll={() => setOpenAll((v) => !v)} />}

      <p
        className="rounded-lg border border-amber-700/50 bg-amber-900 p-3 text-sm text-amber-200"
        data-testid="allocation-disclaimer"
      >
        ⚠️ {data?.disclaimer ?? FALLBACK_DISCLAIMER}
      </p>
    </div>
  );
}

function Allocation({ d, openAll, onToggleAll }: { d: MyAllocationResponse; openAll: boolean; onToggleAll: () => void }) {
  const t = d.template;
  const tilt = d.tilt;
  const weightOf = (ac: string): number | undefined => t.weights.find((w) => w.assetClass === ac)?.weight;
  const adjustedOf = (ac: string): number | undefined => tilt.adjustedWeights.find((w) => w.assetClass === ac)?.weight;

  return (
    <>
      {/* Hồ sơ */}
      <div className="rounded-lg bg-slate-900 text-slate-100 p-6" data-testid="allocation-profile">
        <p className="text-sm text-slate-400">Bậc hồ sơ của bạn</p>
        <p className="mt-1 text-3xl font-bold text-emerald-300">{d.profile.band.label}</p>
        <p className="mt-1 text-sm text-slate-400">
          Tổng điểm {d.profile.score} · Mẫu phân bổ: <span className="text-slate-200">{t.name}</span>
        </p>
        <a className="mt-2 inline-block text-sm text-emerald-400 underline" href="#/profile">
          Xem / sửa hồ sơ
        </a>
        <a className="mt-2 ml-4 inline-block text-sm text-emerald-400 underline" href="#/channels" data-testid="allocation-channels-link">
          Xem đặc tính từng loại kênh
        </a>
      </div>

      {/* Template J2 */}
      <div className="rounded-lg bg-slate-900 text-slate-100 p-4">
        <h2 className="mb-1 text-lg font-semibold">Dải phân bổ theo loại tài sản</h2>
        <p className="mb-3 text-xs text-slate-400">
          Tỷ trọng giữa dải là trung điểm của dải, sau khi loại lớp bị ràng buộc và chuẩn hoá tổng về 100%.
        </p>
        <table className="w-full text-sm" data-testid="allocation-table">
          <thead className="text-left text-slate-400">
            <tr>
              <th className="py-1">Loại tài sản</th>
              <th className="py-1 text-right">Dải</th>
              <th className="py-1 text-right">Tỷ trọng giữa dải</th>
              <th className="py-1 pl-3" aria-hidden="true" />
            </tr>
          </thead>
          <tbody>
            {t.ranges.map((r) => {
              const w = weightOf(r.assetClass);
              const excluded = d.excludedClasses.includes(r.assetClass);
              return (
                <tr key={r.assetClass} className="border-t border-slate-800" data-testid={`row-${r.assetClass}`}>
                  <td className="py-1.5">{r.label}</td>
                  <td className="py-1.5 text-right tabular-nums">
                    {r.min}–{r.max}%
                  </td>
                  <td className="py-1.5 text-right tabular-nums">
                    {excluded || w === undefined ? <span className="text-slate-500">Bị loại</span> : pp(w)}
                  </td>
                  <td className="w-40 py-1.5 pl-3">
                    <div className="h-2 rounded bg-slate-800">
                      <div className="h-2 rounded bg-emerald-500" style={{ width: `${Math.min(100, w ?? 0)}%` }} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {d.excludedClasses.length > 0 && (
          <div className="mt-3 rounded bg-slate-800 p-3 text-sm" data-testid="allocation-excluded">
            Lớp bị loại do ràng buộc của bạn:{" "}
            {d.excludedClasses.map((ac) => t.ranges.find((r) => r.assetClass === ac)?.label ?? ac).join(", ")}.
          </div>
        )}
        {d.constraintNotes.map((n) => (
          <p key={n} className="mt-2 text-xs text-slate-400">
            {n}
          </p>
        ))}
      </div>

      {/* Backtest */}
      <div className="rounded-lg bg-slate-900 text-slate-100 p-4">
        <h2 className="mb-1 text-lg font-semibold">Chỉ số backtest của mẫu này</h2>
        <p className="mb-3 text-xs text-slate-400">
          {t.period.startDate} → {t.period.endDate}
        </p>
        <p
          className="mb-3 rounded bg-amber-900 px-3 py-2 text-sm font-medium text-amber-200"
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
        <h3 className="mb-1 mt-4 text-sm font-semibold text-slate-300">Từng loại tài sản (100% một loại, cùng giai đoạn)</h3>
        <table className="w-full text-sm" data-testid="allocation-perclass">
          <thead className="text-left text-slate-400">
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
              <tr key={c.assetClass} className="border-t border-slate-800">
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
      </div>

      {/* Giả định / giới hạn */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg bg-slate-900 text-slate-100 p-4" data-testid="allocation-assumptions">
          <h2 className="mb-2 text-lg font-semibold">Giả định</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
            {t.assumptions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-lg bg-slate-900 text-slate-100 p-4" data-testid="allocation-limitations">
          <h2 className="mb-2 text-lg font-semibold">Giới hạn</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
            {t.limitations.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Nghiêng GRI */}
      <div className="rounded-lg bg-slate-900 text-slate-100 p-4" data-testid="allocation-tilt">
        <h2 className="mb-2 text-lg font-semibold">Nghiêng theo GRI</h2>
        <p className="text-sm text-slate-400" data-testid="allocation-gri">
          {tilt.gri.value === null
            ? "Chưa có dữ liệu GRI."
            : `GRI hiện tại ${tilt.gri.value.toFixed(1)}${tilt.gri.bandLabel ? ` (${tilt.gri.bandLabel})` : ""}${
                tilt.gri.date ? ` · phiên ${tilt.gri.date}` : ""
              }`}
          {tilt.gri.stale && " "}
          {tilt.gri.stale && (
            <span className="ml-2 rounded bg-amber-900 px-2 py-0.5 text-xs text-amber-300">dữ liệu cũ</span>
          )}
        </p>
        {!tilt.enabled ? (
          <p className="mt-2 rounded bg-slate-800 p-3 text-sm" data-testid="tilt-off">
            Đã tắt nghiêng theo GRI — phân bổ giữ nguyên mẫu gốc. Bật lại ở trang{" "}
            <a className="text-emerald-400 underline" href="#/profile">
              Hồ sơ
            </a>
            .
          </p>
        ) : !tilt.applied ? (
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300" data-testid="tilt-not-applied">
            {tilt.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        ) : (
          <>
            <table className="mt-3 w-full text-sm" data-testid="tilt-table">
              <thead className="text-left text-slate-400">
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
                    <tr key={w.assetClass} className="border-t border-slate-800">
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
                <li key={a.assetClass} className="rounded bg-slate-800 px-3 py-2 text-slate-300">
                  <span className="font-medium">{a.label}:</span> {a.reason}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-slate-400" data-testid="tilt-compare">
              Backtest cùng giai đoạn — không nghiêng: CAGR {pct(tilt.backtestWithout.cagr)}, sụt giảm tối đa{" "}
              {pct(tilt.backtestWithout.maxDrawdown)}, Sharpe <Sharpe value={tilt.backtestWithout.sharpe} />. Có nghiêng:
              CAGR {pct(tilt.backtestWith.cagr)}, sụt giảm tối đa {pct(tilt.backtestWith.maxDrawdown)}, Sharpe{" "}
              <Sharpe value={tilt.backtestWith.sharpe} />. {t.pastLabel}
            </p>
          </>
        )}
      </div>

      {d.context && <ContextSection d={d} />}

      {/* J4 — so với tài sản hiện có */}
      <AllocationGapSection />

      {/* Vì sao */}
      <div className="rounded-lg bg-slate-900 text-slate-100 p-4" data-testid="allocation-why">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Vì sao ra các con số này</h2>
          <button className="text-xs text-emerald-400 underline" onClick={onToggleAll}>
            {openAll ? "Đóng tất cả" : "Mở tất cả"}
          </button>
        </div>
        <div className="space-y-1">
          {d.why.map((w) => (
            <details
              key={w.subject}
              open={openAll}
              className="rounded bg-slate-800 px-3 py-2 text-sm"
            >
              <summary className="cursor-pointer font-medium">{w.subject}</summary>
              <p className="mt-1 text-slate-300">{w.text}</p>
            </details>
          ))}
        </div>
      </div>
    </>
  );
}

function Metric({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded bg-slate-800 p-3">
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

/** Chỉ báo bối cảnh theo lớp — chỉ HIỂN THỊ + xem trước (chưa áp vào phân bổ). */
function ContextSection({ d }: { d: MyAllocationResponse }) {
  const c = d.context!;
  const base = d.tilt.adjustedWeights;
  return (
    <div className="rounded-lg bg-slate-900 p-4 text-slate-100" data-testid="allocation-context">
      <h2 className="text-lg font-semibold">Chỉ báo bối cảnh theo lớp tài sản</h2>
      <p className="mt-1 text-xs text-slate-400">
        {c.activeCount === 0 ? "Hiện không chỉ báo nào vượt ngưỡng." : `${c.activeCount} chỉ báo đang vượt ngưỡng.`}{" "}
        {c.applied
          ? "Bạn đã bật áp chỉ báo trong hồ sơ: phần so với tài sản hiện có dùng cột “Nếu áp chỉ báo”."
          : c.enabled
            ? "Bạn đã bật áp chỉ báo; hiện không chỉ báo nào vượt ngưỡng nên phân bổ giữ nguyên."
            : "Đang chỉ để tham khảo (bật “Áp chỉ báo bối cảnh” trong #/profile để áp vào phân bổ)."}
      </p>
      <ul className="mt-3 space-y-2 text-sm">
        {c.indicators.map((i) => (
          <li key={i.id} className="rounded bg-slate-800 p-2" data-testid={`context-${i.id}`} data-active={i.active}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">{i.label}</span>
              <span
                className={`rounded border px-2 py-0.5 text-xs ${i.active ? "border-amber-700 bg-amber-900/40 text-amber-200" : "border-slate-600 text-slate-300"}`}
              >
                {i.stale ? "Dữ liệu cũ" : i.active ? "Vượt ngưỡng" : "Trong ngưỡng"}
              </span>
            </div>
            <p className="mt-1 text-slate-300">{i.text}</p>
            <p className="mt-1 text-xs text-slate-500">{i.evidence}</p>
          </li>
        ))}
      </ul>
      {c.activeCount > 0 && (
        <table className="mt-3 w-full text-sm" data-testid="context-preview">
          <thead className="text-left text-xs text-slate-400">
            <tr>
              <th className="py-1">Lớp</th>
              <th className="py-1 text-right">Hiện tại</th>
              <th className="py-1 text-right">Nếu áp chỉ báo</th>
            </tr>
          </thead>
          <tbody>
            {c.previewWeights.map((w) => (
              <tr key={w.assetClass} className="border-t border-slate-800">
                <td className="py-1">{w.label}</td>
                <td className="py-1 text-right tabular-nums">{pct((base.find((b) => b.assetClass === w.assetClass)?.weight ?? 0) / 100)}</td>
                <td className="py-1 text-right tabular-nums">{pct(w.weight / 100)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="mt-2 text-xs text-slate-500">{c.disclaimer}</p>
    </div>
  );
}
