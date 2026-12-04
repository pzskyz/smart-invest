import { useEffect, useMemo, useState } from "react";
import type { StockScreenResponse } from "@smart-invest/shared";
import { investorApi } from "./investorProfileApi.js";
import { Card, Disclaimer, LinkButton, Notice, PageHeader } from "./ui";

// ── K3 — Trang #/stock-screen: so từng mã VN30 với ngưỡng hồ sơ của TÔI ──
// Mọi số/nhãn/lý do RENDER TỪ GET /api/stock-screen. Thứ tự = thứ tự API (mã A→Z) — KHÔNG xếp hạng,
// KHÔNG sắp theo số đo. Bộ lọc chỉ ẩn/hiện theo nhãn. Màu TRUNG TÍNH (slate/amber), không xanh/đỏ.

type Item = StockScreenResponse["items"][number];
type Filter = "all" | Item["label"];

const pct = (x: number | null, d = 1): string => (x === null ? "—" : (x * 100).toFixed(d).replace(".", ",") + "%");
const neg = (x: number | null): string => (x === null ? "—" : x === 0 ? "0%" : "−" + pct(x));
const num = (x: number | null): string => (x === null ? "—" : x.toFixed(2).replace(".", ","));
const ty = (v: number | null): string => (v === null ? "—" : (v / 1e9).toFixed(0) + " tỷ");

const LABEL_CLASS: Record<Item["label"], string> = {
  trong_nguong: "border-line-strong bg-raised-hover text-ink",
  vuot_nguong: "border-caution-line bg-caution-panel text-caution",
  chua_du_du_lieu: "border-dashed border-line-strong bg-raised text-ink",
  loai_theo_rang_buoc: "border-line-strong bg-panel text-ink-subtle",
};
const FILTERS: Array<{ id: Filter; text: string }> = [
  { id: "all", text: "Tất cả" },
  { id: "trong_nguong", text: "Trong ngưỡng" },
  { id: "vuot_nguong", text: "Vượt ngưỡng" },
  { id: "chua_du_du_lieu", text: "Chưa đủ dữ liệu" },
];
const FALLBACK_DISCLAIMER = "Thông tin tham khảo về đặc tính quá khứ của từng mã, không phải tư vấn đầu tư.";

export default function StockScreenPage() {
  const [data, setData] = useState<StockScreenResponse | null>(null);
  const [noProfile, setNoProfile] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    investorApi
      .stockScreen()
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
    <div className="mx-auto max-w-5xl space-y-6 p-4">
      <PageHeader title="Mã VN30 so với hồ sơ của TÔI" />
      {loading && <p className="text-sm text-ink-muted">Đang tải…</p>}
      {error ? (
        <Notice tone="caution" role="alert" title="Lỗi:">
          {error}
        </Notice>
      ) : null}
      {noProfile && (
        <Card className="p-6 text-ink" data-testid="screen-no-profile">
          <p className="text-ink">Bạn chưa có hồ sơ nhà đầu tư, vì vậy chưa so được từng mã với ngưỡng của bạn.</p>
          <LinkButton href="#/profile" variant="primary" className="mt-3">
            Làm bảng hỏi 10 câu
          </LinkButton>
        </Card>
      )}
      {data && <Screen d={data} />}
      <Disclaimer data-testid="screen-disclaimer">
        {data?.disclaimer ?? FALLBACK_DISCLAIMER}
      </Disclaimer>
    </div>
  );
}

/** Tách chuỗi có "#/channels" thành text + link */
function WithChannelsLink({ text }: { text: string }) {
  const [a, b] = text.split("#/channels");
  if (b === undefined) return <>{text}</>;
  return (
    <>
      {a}
      <a className="text-accent underline" href="#/channels">
        #/channels
      </a>
      {b}
    </>
  );
}

function Screen({ d }: { d: StockScreenResponse }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [expanded, setExpanded] = useState(d.defaultView === "table");
  const t = d.thresholds;
  return (
    <>
      <Card className="p-4 text-ink" data-testid="screen-profile">
        <p className="text-sm text-ink-muted">Hồ sơ của bạn</p>
        <p className="mt-1 text-2xl font-bold">{d.profile.band.label}</p>
        <ul className="mt-2 grid gap-1 text-sm text-ink sm:grid-cols-2" data-testid="screen-thresholds">
          <li>Sụt giảm sâu nhất ≤ {pct(t.drawdownLimit, 0)}</li>
          <li>Biến động/năm ≤ {t.volLimit === null ? "không có số cụ thể (bỏ qua)" : pct(t.volLimit, 0)}</li>
          <li>Beta so với VN30 ≤ {num(t.betaLimit)}</li>
          <li>Giá trị khớp lệnh trung vị ≥ {ty(t.liquidityMinVnd)} đồng/phiên</li>
          {t.shortHorizon && <li>Thời hạn dưới 1 năm: 12 tháng tệ nhất ≥ −10%</li>}
        </ul>
        {d.mySectorShares.length > 0 && (
          <p className="mt-2 text-xs text-ink-muted" data-testid="screen-my-sectors">
            Phần cổ phiếu bạn đang có theo ngành: {d.mySectorShares.map((s) => `${s.sector} ${pct(s.share, 0)}`).join(" · ")}
          </p>
        )}
        <p className="mt-2 text-xs text-ink-subtle" data-testid="screen-data">
          Dữ liệu giá đến phiên {d.data.lastDate ?? "—"} · {d.data.universeSize} mã
          {d.data.listSource ? ` · danh sách từ ${d.data.listSource}` : ""}
          {d.data.stale ? " · dữ liệu đã cũ, số đo có thể lệch" : ""}
        </p>
        <a className="mt-2 inline-block text-sm text-accent underline" href="#/profile">
          Xem / sửa hồ sơ
        </a>
      </Card>

      <p className="rounded bg-raised p-3 text-sm text-ink" data-testid="screen-guide">
        <WithChannelsLink text={d.guide} />
      </p>
      {d.summaryNote && (
        <p className="rounded bg-raised p-3 text-sm text-ink" data-testid="screen-summary">
          <WithChannelsLink text={d.summaryNote} />
        </p>
      )}

      {!expanded ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="rounded border border-line-strong bg-panel px-4 py-2 text-sm text-ink"
          data-testid="screen-expand"
        >
          Xem đặc tính {d.items.length} mã (tham khảo)
        </button>
      ) : (
        <ScreenTable d={d} filter={filter} setFilter={setFilter} />
      )}
    </>
  );
}

function ScreenTable({ d, filter, setFilter }: { d: StockScreenResponse; filter: Filter; setFilter: (f: Filter) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const shown = useMemo(() => d.items.filter((i) => filter === "all" || i.label === filter), [d.items, filter]);
  return (
    <>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc theo nhãn">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            aria-pressed={filter === f.id}
            className={`rounded border px-3 py-1 text-sm ${filter === f.id ? "border-accent bg-accent-strong/20 text-accent" : "border-line-strong bg-panel text-ink"}`}
          >
            {f.text} ({f.id === "all" ? d.items.length : (d.counts[f.id] ?? 0)})
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-lg bg-panel text-ink">
        <table className="w-full text-sm" data-testid="screen-table">
          <thead className="text-left text-xs text-ink-muted">
            <tr>
              <th className="p-2">Mã</th>
              <th className="p-2">Ngành</th>
              <th className="p-2">Nhãn</th>
              <th className="p-2 text-right">Sụt giảm sâu nhất</th>
              <th className="p-2 text-right">Biến động năm</th>
              <th className="p-2 text-right">Beta</th>
              <th className="p-2 text-right">Khớp lệnh TV 60 phiên</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((i) => (
              <Row key={i.symbol} i={i} open={open === i.symbol} toggle={() => setOpen(open === i.symbol ? null : i.symbol)} />
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <p className="p-3 text-sm text-ink-muted">Không có mã nào với nhãn này.</p>}
      </div>
      <p className="text-xs text-ink-subtle">
        Số đo trên giá đã điều chỉnh cổ tức/chia tách, cửa sổ tối đa 3 năm gần nhất. Kết quả quá khứ — không cam kết kết quả tương lai.
      </p>
    </>
  );
}

function Row({ i, open, toggle }: { i: Item; open: boolean; toggle: () => void }) {
  const m = i.measure;
  return (
    <>
      <tr className="border-t border-line" data-testid={`screen-row-${i.symbol}`}>
        <td className="p-2 font-medium">
          <button type="button" className="underline decoration-dotted" onClick={toggle} aria-expanded={open}>
            {i.symbol}
          </button>
          {i.inMyPortfolio && <span className="ml-1 text-xs text-ink-muted">(đang có)</span>}
          <a className="ml-2 text-xs text-accent underline" href={`#/stock/${i.symbol}`} aria-label={`Chi tiết ${i.symbol}`}>
            chi tiết
          </a>
        </td>
        <td className="p-2 text-ink">{i.sector}</td>
        <td className="p-2">
          <span className={`rounded border px-2 py-0.5 text-xs ${LABEL_CLASS[i.label]}`} data-testid={`screen-label-${i.symbol}`} data-label={i.label}>
            {i.labelText}
          </span>
        </td>
        <td className="p-2 text-right tabular-nums">{neg(m.maxDrawdown)}</td>
        <td className="p-2 text-right tabular-nums">{pct(m.volAnn)}</td>
        <td className="p-2 text-right tabular-nums">{num(m.beta)}</td>
        <td className="p-2 text-right tabular-nums">{ty(m.liquidityVnd)}</td>
      </tr>
      {open && (
        <tr data-testid={`screen-why-${i.symbol}`}>
          <td colSpan={7} className="bg-raised p-3 text-sm">
            <ul className="list-disc space-y-1 pl-5 text-ink">
              {i.checks.map((c) => (
                <li key={c.id}>
                  {c.pass ? "✓" : "✗"} {c.text}
                </li>
              ))}
              {i.notes.map((n) => (
                <li key={n} className="text-ink-muted">
                  {n}
                </li>
              ))}
            </ul>
            {m.from && <p className="mt-1 text-xs text-ink-subtle">Kỳ đo {m.from} → {m.to} ({m.sessions} phiên)</p>}
          </td>
        </tr>
      )}
    </>
  );
}
