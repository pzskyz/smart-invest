import { useEffect, useState } from "react";
import type { StockDetailResponse } from "@smart-invest/shared";
import { API_BASE_URL, HttpError, http } from "./api.js";
import { investorApi } from "./investorProfileApi.js";

// ── K2 — Trang #/stock/<MÃ>: "Mã này trong tài sản của TÔI" ──
// DỮ KIỆN (có nguồn + ngày) tách khỏi DIỄN GIẢI. Không giá mục tiêu, không nhãn đánh giá mua/bán. Màu trung tính.

const pct = (x: number | null | undefined, d = 1): string => (x === null || x === undefined ? "—" : (x * 100).toFixed(d).replace(".", ",") + "%");
const vnd = (x: number | null | undefined): string => (x === null || x === undefined ? "—" : Math.round(x).toLocaleString("vi-VN"));
const ty = (x: number | null | undefined): string => (x === null || x === undefined ? "—" : (x / 1e9).toLocaleString("vi-VN", { maximumFractionDigits: 0 }) + " tỷ");
const num = (x: number | null | undefined, d = 2): string => (x === null || x === undefined ? "—" : x.toFixed(d).replace(".", ","));

export function symbolFromHash(hash: string): string | null {
  const m = /^#\/?stock\/([A-Za-z0-9]{2,10})/.exec(hash);
  return m ? m[1]!.toUpperCase() : null;
}

export default function StockDetailPage() {
  const [symbol, setSymbol] = useState<string | null>(() => symbolFromHash(window.location.hash));
  const [data, setData] = useState<StockDetailResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const on = () => setSymbol(symbolFromHash(window.location.hash));
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  useEffect(() => {
    if (!symbol) return;
    let cancelled = false;
    setData(null);
    setError(null);
    http<StockDetailResponse>(`${API_BASE_URL}/api/stock/${encodeURIComponent(symbol)}`)
      .then((d) => !cancelled && setData(d))
      .catch((e) => {
        if (cancelled) return;
        setError(e instanceof HttpError && e.status === 404 ? `${symbol} không thuộc danh sách VN30 hiện có.` : e instanceof Error ? e.message : String(e));
      });
    return () => {
      cancelled = true;
    };
  }, [symbol]);

  if (!symbol)
    return (
      <div className="mx-auto max-w-4xl p-4 text-slate-300">
        Chọn một mã ở trang <a className="text-sky-300 underline" href="#/stock-screen">Lọc mã</a>.
      </div>
    );

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4">
      <a className="text-sm text-sky-300 underline" href="#/stock-screen">
        ← Lọc mã
      </a>
      <h1 className="text-2xl font-bold">
        {symbol} trong tài sản của TÔI
      </h1>
      {!data && !error && <p className="text-sm text-slate-400">Đang tải…</p>}
      {error && (
        <p role="alert" className="rounded bg-slate-800 px-3 py-2 text-amber-200">
          {error}
        </p>
      )}
      {data && <Detail d={data} />}
    </div>
  );
}

function Detail({ d }: { d: StockDetailResponse }) {
  const p = d.facts.price;
  const f = d.facts.fundamentals;
  const m = d.facts.measure;
  return (
    <>
      <section className="rounded-lg bg-slate-900 p-4 text-slate-100" data-testid="stock-facts">
        <h2 className="text-lg font-semibold">Dữ kiện</h2>
        <p className="text-xs text-slate-400">
          {d.sector} · {d.exchange}
          {d.sectorPeers.length > 0 && ` · cùng ngành trong VN30: ${d.sectorPeers.join(", ")}`}
        </p>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <Fact label={`Giá đóng cửa (${p.date ?? "—"})`} value={vnd(p.last)} />
          <Fact label="Thấp – cao 52 tuần" value={`${vnd(p.low52w)} – ${vnd(p.high52w)}`} />
          <Fact label="Thay đổi 1 năm" value={p.change1y === null ? "—" : (p.change1y < 0 ? "−" : "+") + pct(Math.abs(p.change1y))} />
          <Fact label="Khớp lệnh TV 60 phiên" value={ty(m.liquidityVnd)} />
        </dl>
        <p className="mt-1 text-xs text-slate-500">Nguồn: {p.source}</p>
        {f ? (
          <>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4" data-testid="stock-fundamentals">
              <Fact label="P/E" value={num(f.pe, 1)} />
              <Fact label="EPS (đồng)" value={vnd(f.eps)} />
              <Fact label="Vốn hoá" value={ty(f.marketCap)} />
              <Fact label="Tỷ suất cổ tức" value={pct(f.dividendYield)} />
              <Fact label="Doanh thu 4 quý" value={ty(f.salesTtm)} />
              <Fact label="Lợi nhuận 4 quý" value={ty(f.netProfitTtm)} />
              <Fact label="Sở hữu nước ngoài" value={pct(f.foreignOwnership)} />
            </dl>
            <p className="mt-1 text-xs text-slate-500">
              Nguồn: {f.source}, ngày {f.asOf}
            </p>
          </>
        ) : (
          <p className="mt-3 text-sm text-slate-400">Chưa có dữ liệu cơ bản.</p>
        )}
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4" data-testid="stock-measure">
          <Fact label="Biến động năm" value={pct(m.volAnn)} />
          <Fact label="Sụt giảm sâu nhất" value={m.maxDrawdown === null ? "—" : "−" + pct(m.maxDrawdown)} />
          <Fact label="Beta so với VN30" value={num(m.beta)} />
          <Fact label="12 tháng tệ nhất" value={m.worstYear === null ? "—" : (m.worstYear < 0 ? "−" : "+") + pct(Math.abs(m.worstYear))} />
        </dl>
        <p className="mt-1 text-xs text-slate-500">
          Kỳ đo {m.from ?? "—"} → {m.to ?? "—"} ({m.sessions} phiên, giá đã điều chỉnh). Kết quả quá khứ — không cam kết kết quả tương lai.
        </p>
      </section>

      <section className="rounded-lg bg-slate-900 p-4 text-slate-100" data-testid="stock-position">
        <h2 className="text-lg font-semibold">Vị thế của bạn</h2>
        {d.position.held ? (
          <ul className="mt-2 space-y-1 text-sm text-slate-300">
            <li>
              Số lượng: {d.position.qty.toLocaleString("vi-VN")} · giá trị {vnd(d.position.valueVND)} đồng
            </li>
            <li>Tỷ trọng trong tổng tài sản: {pct(d.position.shareOfTotal)}</li>
            <li>Tỷ trọng trong phần cổ phiếu VN30 bạn có: {pct(d.position.shareOfVn30Holdings)}</li>
          </ul>
        ) : (
          <p className="mt-2 text-sm text-slate-400">Bạn chưa có khoản nào gắn mã {d.symbol}.</p>
        )}
        {d.position.sectorShareOfVn30Holdings !== null && d.position.sectorShareOfVn30Holdings > 0 && (
          <p className="mt-1 text-sm text-slate-300">
            Ngành {d.sector} chiếm {pct(d.position.sectorShareOfVn30Holdings)} phần cổ phiếu VN30 bạn có.
          </p>
        )}
        <p className="mt-1 text-xs text-slate-500">{d.position.note}</p>
      </section>

      <section className="rounded-lg bg-slate-900 p-4 text-slate-100" data-testid="stock-interpretation">
        <h2 className="text-lg font-semibold">Diễn giải (so với hồ sơ của bạn)</h2>
        {d.profileFit ? (
          <>
            <p className="mt-1 text-sm">
              Bậc {d.profileFit.band.label}: <span className="rounded border border-slate-500 px-2 py-0.5 text-xs">{d.profileFit.labelText}</span>
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
              {d.profileFit.checks.map((c) => (
                <li key={c.id}>
                  {c.pass ? "✓" : "✗"} {c.text}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="mt-1 text-sm text-slate-400">
            Chưa có hồ sơ — <a className="text-sky-300 underline" href="#/profile">làm bảng hỏi</a> để so với ngưỡng của bạn.
          </p>
        )}
        <ul className="mt-2 space-y-1 text-sm text-slate-300">
          {d.interpretation.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>

      <WatchBox symbol={d.symbol} />

      <section className="rounded-lg bg-slate-900 p-4 text-slate-100" data-testid="stock-news">
        <h2 className="text-lg font-semibold">Tin có nhắc {d.symbol}</h2>
        {d.news.length === 0 ? (
          <p className="mt-1 text-sm text-slate-400">Chưa có tin trong dữ liệu tin tức đã thu thập.</p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm">
            {d.news.map((n) => (
              <li key={n.link}>
                <span className="text-xs text-slate-500">
                  {n.date} · {n.source}
                </span>{" "}
                <a className="text-sky-300 underline" href={n.link} target="_blank" rel="noreferrer noopener">
                  {n.headline}
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="rounded-lg border border-amber-700/50 bg-amber-900 p-3 text-sm text-amber-200" data-testid="stock-disclaimer">
        ⚠️ {d.disclaimer}
      </p>
    </>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

/** K4 — Theo dõi + nhật ký luận điểm (người dùng tự ghi) */
function WatchBox({ symbol }: { symbol: string }) {
  const [watched, setWatched] = useState<boolean | null>(null);
  const [note, setNote] = useState("");
  const [alertPct, setAlertPct] = useState(5);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    investorApi
      .watchlist()
      .then((w) => {
        const it = w.items.find((i) => i.symbol === symbol);
        setWatched(!!it);
        setNote(it?.note ?? "");
        setAlertPct(it?.alertPct ?? 5);
      })
      .catch(() => setWatched(false));
  }, [symbol]);
  async function save() {
    setMsg(null);
    try {
      await investorApi.watch(symbol, { note: note.trim() === "" ? null : note, alertPct });
      setWatched(true);
      setMsg("Đã lưu.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    }
  }
  async function unwatch() {
    setMsg(null);
    try {
      await investorApi.unwatch(symbol);
      setWatched(false);
      setMsg("Đã bỏ theo dõi.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <section className="rounded-lg bg-slate-900 p-4 text-slate-100" data-testid="stock-watch">
      <h2 className="text-lg font-semibold">Theo dõi & nhật ký luận điểm</h2>
      <p className="text-xs text-slate-400">Ghi lý do bạn quan tâm mã này để tự đối chiếu sau — ứng dụng không đưa tín hiệu.</p>
      <textarea
        className="mt-2 w-full rounded bg-slate-800 p-2 text-sm"
        rows={3}
        maxLength={2000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        aria-label="Nhật ký luận điểm"
      />
      <label className="mt-2 flex items-center gap-2 text-sm text-slate-300">
        Chuông khi giá 1 phiên thay đổi ≥
        <input
          type="number"
          min={1}
          max={30}
          value={alertPct}
          onChange={(e) => setAlertPct(Number(e.target.value) || 5)}
          className="w-16 rounded bg-slate-800 px-2 py-1"
          aria-label="Ngưỡng chuông (%)"
        />
        %
      </label>
      <div className="mt-2 flex gap-2">
        <button type="button" className="rounded bg-slate-600 px-3 py-1.5 text-sm" onClick={save}>
          {watched ? "Lưu" : "Theo dõi"}
        </button>
        {watched && (
          <button type="button" className="rounded bg-slate-800 px-3 py-1.5 text-sm" onClick={unwatch}>
            Bỏ theo dõi
          </button>
        )}
      </div>
      {msg && <p className="mt-1 text-xs text-slate-400">{msg}</p>}
    </section>
  );
}
