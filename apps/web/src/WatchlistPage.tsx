import { useCallback, useEffect, useState } from "react";
import type { WatchlistResponse } from "@smart-invest/shared";
import { investorApi } from "./investorProfileApi.js";

// ── K4 — Trang #/watchlist: mã đang theo dõi + sự kiện có nguồn + nhật ký luận điểm ──
// Không tín hiệu mua/bán. Thứ tự mã A→Z. Màu trung tính.

const pct = (x: number | null): string => (x === null ? "—" : (x < 0 ? "−" : "+") + (Math.abs(x) * 100).toFixed(1).replace(".", ",") + "%");

export default function WatchlistPage() {
  const [data, setData] = useState<WatchlistResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    investorApi
      .watchlist()
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);
  useEffect(load, [load]);

  async function remove(symbol: string) {
    try {
      await investorApi.unwatch(symbol);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4">
      <h1 className="text-2xl font-bold">Mã đang theo dõi</h1>
      {error && (
        <p role="alert" className="rounded bg-slate-800 px-3 py-2 text-amber-200">
          Lỗi: {error}
        </p>
      )}
      {!data && !error && <p className="text-sm text-slate-400">Đang tải…</p>}
      {data && data.items.length === 0 && (
        <p className="rounded-lg bg-slate-900 p-4 text-sm text-slate-300" data-testid="watch-empty">
          Chưa theo dõi mã nào. Mở một mã từ <a className="text-sky-300 underline" href="#/stock-screen">Lọc mã</a> rồi bấm “Theo dõi”.
        </p>
      )}
      {data && data.events.length > 0 && (
        <section className="rounded-lg bg-slate-900 p-4 text-slate-100" data-testid="watch-events">
          <h2 className="text-lg font-semibold">Sự kiện gần đây</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {data.events.map((e) => (
              <li key={e.id}>
                <span className="text-xs text-slate-500">
                  {e.date} · {e.symbol} · {e.kind === "gia" ? "giá" : "tin"}
                </span>{" "}
                {e.link ? (
                  <a className="text-sky-300 underline" href={e.link} target="_blank" rel="noreferrer noopener">
                    {e.text}
                  </a>
                ) : (
                  e.text
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {data && data.items.length > 0 && (
        <div className="space-y-3" data-testid="watch-list">
          {data.items.map((i) => (
            <section key={i.symbol} className="rounded-lg bg-slate-900 p-4 text-slate-100" data-testid={`watch-${i.symbol}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <a className="text-lg font-semibold underline decoration-dotted" href={`#/stock/${i.symbol}`}>
                  {i.symbol}
                </a>
                <span className="text-sm tabular-nums text-slate-300">
                  {i.lastPrice === null ? "—" : Math.round(i.lastPrice).toLocaleString("vi-VN")} ({pct(i.change1d)} phiên {i.lastDate ?? "—"})
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {i.sector ?? "—"} · chuông khi giá 1 phiên thay đổi ≥ {i.alertPct}%
              </p>
              {i.note && <p className="mt-2 whitespace-pre-wrap rounded bg-slate-800 p-2 text-sm text-slate-200">{i.note}</p>}
              <button type="button" className="mt-2 text-xs text-slate-400 underline" onClick={() => remove(i.symbol)}>
                Bỏ theo dõi
              </button>
            </section>
          ))}
        </div>
      )}
      <p className="text-xs text-slate-500">{data?.disclaimer}</p>
    </div>
  );
}
