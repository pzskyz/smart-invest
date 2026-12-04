import { useCallback, useEffect, useState } from "react";
import type { WatchlistResponse } from "@smart-invest/shared";
import { investorApi } from "./investorProfileApi.js";
import { Button, Card, Disclaimer, Notice, PageHeader } from "./ui";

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
      <PageHeader title="Mã đang theo dõi" />
      {error ? (
        <Notice tone="caution" role="alert" title="Lỗi:">
          {error}
        </Notice>
      ) : null}
      {!data && !error && <p className="text-sm text-ink-muted">Đang tải…</p>}
      {data && data.items.length === 0 && (
        <Card className="p-4 text-sm text-ink" data-testid="watch-empty">
          Chưa theo dõi mã nào. Mở một mã từ <a className="text-accent underline" href="#/stock-screen">Lọc mã</a> rồi bấm “Theo dõi”.
        </Card>
      )}
      {data && data.events.length > 0 && (
        <Card className="p-4 text-ink" data-testid="watch-events">
          <h2 className="text-lg font-semibold">Sự kiện gần đây</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {data.events.map((e) => (
              <li key={e.id}>
                <span className="text-xs text-ink-subtle">
                  {e.date} · {e.symbol} · {e.kind === "gia" ? "giá" : "tin"}
                </span>{" "}
                {e.link ? (
                  <a className="text-accent underline" href={e.link} target="_blank" rel="noreferrer noopener">
                    {e.text}
                  </a>
                ) : (
                  e.text
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {data && data.items.length > 0 && (
        <div className="space-y-3" data-testid="watch-list">
          {data.items.map((i) => (
            <Card key={i.symbol} className="p-4 text-ink" data-testid={`watch-${i.symbol}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <a className="text-lg font-semibold underline decoration-dotted" href={`#/stock/${i.symbol}`}>
                  {i.symbol}
                </a>
                <span className="text-sm tabular-nums text-ink">
                  {i.lastPrice === null ? "—" : Math.round(i.lastPrice).toLocaleString("vi-VN")} ({pct(i.change1d)} phiên {i.lastDate ?? "—"})
                </span>
              </div>
              <p className="text-xs text-ink-muted">
                {i.sector ?? "—"} · chuông khi giá 1 phiên thay đổi ≥ {i.alertPct}%
              </p>
              {i.note && <p className="mt-2 whitespace-pre-wrap rounded bg-raised p-2 text-sm text-ink">{i.note}</p>}
              <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => remove(i.symbol)}>
                Bỏ theo dõi
              </Button>
            </Card>
          ))}
        </div>
      )}
      <Disclaimer>{data?.disclaimer ?? ""}</Disclaimer>
    </div>
  );
}
