import { useEffect, useState } from "react";
import type { ChannelFitResponse } from "@smart-invest/shared";
import { investorApi } from "./investorProfileApi.js";

// ── K1b — Trang #/channels: "Kênh nào hợp với TÔI" ──────────
// Mọi số/nhãn/lý do RENDER TỪ GET /api/channel-fit. Chỉ nói về LOẠI kênh (không tên sản phẩm/mã),
// thứ tự thẻ = thứ tự API (cố định, KHÔNG sắp theo độ khớp). Nhãn bằng CHỮ + màu TRUNG TÍNH
// (slate/amber) — không xanh/đỏ kiểu tín hiệu mua/bán.

type Item = ChannelFitResponse["items"][number];

const pct = (x: number | null, d = 1): string => (x === null ? "—" : (x * 100).toFixed(d).replace(".", ",") + "%");
const signed = (x: number | null): string => (x === null ? "—" : x < 0 ? "−" + pct(-x) : pct(x));
const neg = (x: number | null): string => (x === null ? "—" : x === 0 ? "0%" : "−" + pct(x));

const FIT_CLASS: Record<Item["fit"], string> = {
  khop: "border-slate-400 bg-slate-700 text-slate-100",
  can_nhac: "border-amber-700 bg-amber-900/40 text-amber-200",
  lech: "border-dashed border-slate-500 bg-slate-800 text-slate-300",
  loai_theo_rang_buoc: "border-slate-700 bg-slate-900 text-slate-500",
};

const FALLBACK_DISCLAIMER =
  "Thông tin tham khảo về đặc tính từng LOẠI kênh, không phải tư vấn đầu tư; quá khứ không đảm bảo tương lai.";

export default function ChannelsPage() {
  const [data, setData] = useState<ChannelFitResponse | null>(null);
  const [noProfile, setNoProfile] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    investorApi
      .channelFit()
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
      <h1 className="text-2xl font-bold">Kênh nào hợp với TÔI</h1>

      {loading && <p className="text-sm text-slate-400">Đang tải…</p>}
      {error && (
        <p role="alert" className="rounded bg-slate-800 px-3 py-2 text-amber-200">
          Lỗi: {error}
        </p>
      )}

      {noProfile && (
        <div className="rounded-lg bg-slate-900 p-6 text-slate-100" data-testid="channels-no-profile">
          <p className="text-slate-300">Bạn chưa có hồ sơ nhà đầu tư, vì vậy chưa so được đặc tính từng loại kênh với hồ sơ.</p>
          <a href="#/profile" className="mt-3 inline-block rounded bg-slate-600 px-4 py-2 text-sm font-medium text-slate-100">
            Làm bảng hỏi 10 câu
          </a>
        </div>
      )}

      {data && <Channels d={data} />}

      <p
        className="rounded-lg border border-amber-700/50 bg-amber-900 p-3 text-sm text-amber-200"
        data-testid="channels-disclaimer"
      >
        ⚠️ {data?.disclaimer ?? FALLBACK_DISCLAIMER}
      </p>
    </div>
  );
}

function Channels({ d }: { d: ChannelFitResponse }) {
  return (
    <>
      <div className="rounded-lg bg-slate-900 p-4 text-slate-100" data-testid="channels-profile">
        <p className="text-sm text-slate-400">Hồ sơ của bạn</p>
        <p className="mt-1 text-2xl font-bold">{d.profile.band.label}</p>
        <ul className="mt-2 space-y-1 text-sm text-slate-300">
          <li data-testid="channels-limit-dd">
            Ngưỡng sụt giảm sâu nhất theo bậc: {pct(d.limits.drawdownLimit, 0)}
          </li>
          <li data-testid="channels-limit-vol">
            Biến động/năm bạn chấp nhận:{" "}
            {d.limits.volLimit === null ? "không có số cụ thể (bỏ qua kiểm biến động)" : pct(d.limits.volLimit, 0)}
          </li>
        </ul>
        <p className="mt-2 text-xs text-slate-400" data-testid="channels-gri">
          {d.gri.value !== null && d.gri.bandLabel
            ? `GRI hiện ở ${d.gri.bandLabel}${d.gri.date ? ` (phiên ${d.gri.date})` : ""} — chỉ là ngữ cảnh, không đổi nhãn.`
            : "Chưa có dữ liệu GRI."}
          {d.gri.note ? ` ${d.gri.note}` : ""}
        </p>
        <a className="mt-2 inline-block text-sm text-sky-300 underline" href="#/profile">
          Xem / sửa hồ sơ
        </a>
      </div>

      <div className="space-y-4" data-testid="channels-list">
        {d.items.map((i) => (
          <ChannelCard key={i.id} item={i} staticUpdatedAt={d.staticUpdatedAt} />
        ))}
      </div>
    </>
  );
}

function ChannelCard({ item, staticUpdatedAt }: { item: Item; staticUpdatedAt: string }) {
  const m = item.measure;
  return (
    <section className="rounded-lg bg-slate-900 p-4 text-slate-100" data-testid={`channel-card-${item.id}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{item.label}</h2>
        <span
          className={`rounded border px-2 py-0.5 text-xs font-medium ${FIT_CLASS[item.fit]}`}
          data-testid={`channel-fit-${item.id}`}
          data-fit={item.fit}
        >
          {item.fitLabel}
        </span>
      </div>

      {m.measured ? (
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4" data-testid={`channel-measure-${item.id}`}>
          <div>
            <dt className="text-xs text-slate-400">Biến động năm</dt>
            <dd className="tabular-nums">{pct(m.volAnn)}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-400">Sụt giảm sâu nhất</dt>
            <dd className="tabular-nums">{neg(m.maxDrawdown)}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-400">Năm lịch tệ nhất</dt>
            <dd className="tabular-nums" data-testid={`channel-worst-${item.id}`}>
              {m.worstYear
                ? `${m.worstYear.year}: ${signed(m.worstYear.ret)}`
                : m.period && m.period.startDate === m.period.endDate
                  ? "— (không áp dụng: lãi suất tham chiếu)"
                  : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-400">CAGR (quá khứ)</dt>
            <dd className="tabular-nums">{pct(m.cagr)}</dd>
          </div>
        </dl>
      ) : (
        <p className="mt-3 rounded bg-slate-800 p-2 text-sm text-slate-300" data-testid={`channel-unmeasured-${item.id}`}>
          Chưa đo — đặc tính là giả định có nhãn, không phải số đo từ dữ liệu.
        </p>
      )}
      {m.measured && <p className="mt-1 text-xs text-slate-500">{m.pastLabel}</p>}

      <p className="mt-2 text-xs text-slate-400" data-testid={`channel-source-${item.id}`}>
        Nguồn đo: {m.measureSource}
        {m.period
          ? m.period.startDate === m.period.endDate
            ? ` · tại ${m.period.startDate}`
            : ` · kỳ đo ${m.period.startDate} → ${m.period.endDate}`
          : ""}
      </p>
      {m.notes.map((n) => (
        <p key={n} className="mt-1 text-xs text-slate-500">
          {n}
        </p>
      ))}

      <div className="mt-3 rounded bg-slate-800 p-2 text-sm" data-testid={`channel-static-${item.id}`}>
        <p>
          <span className="text-slate-400">Thanh khoản: </span>
          {m.liquidity}
        </p>
        <p>
          <span className="text-slate-400">Phí điển hình: </span>
          {m.typicalCost}
        </p>
        <p className="mt-1 text-xs text-slate-500">Tổng hợp tham khảo, ngày {staticUpdatedAt}.</p>
      </div>

      <details className="mt-3 text-sm" data-testid={`channel-why-${item.id}`}>
        <summary className="cursor-pointer text-sky-300">Vì sao nhãn này?</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-300">
          {item.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </details>

      {item.context.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs text-slate-400" data-testid={`channel-context-${item.id}`}>
          {item.context.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
