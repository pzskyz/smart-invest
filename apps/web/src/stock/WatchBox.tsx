import { useEffect, useState } from "react";
import { investorApi } from "../investorProfileApi.js";
import { Card } from "../ui";

/** K4 — Theo dõi + nhật ký luận điểm (người dùng tự ghi) */
export default function WatchBox({ symbol }: { symbol: string }) {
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
    <Card className="p-4 text-ink" data-testid="stock-watch">
      <h2 className="text-lg font-semibold">Theo dõi & nhật ký luận điểm</h2>
      <p className="text-xs text-ink-muted">Ghi lý do bạn quan tâm mã này để tự đối chiếu sau — ứng dụng không đưa tín hiệu.</p>
      <textarea
        className="mt-2 w-full rounded-control bg-raised p-2 text-sm text-ink"
        rows={3}
        maxLength={2000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        aria-label="Nhật ký luận điểm"
      />
      <label className="mt-2 flex items-center gap-2 text-sm text-ink">
        Chuông khi giá 1 phiên thay đổi ≥
        <input
          type="number"
          min={1}
          max={30}
          value={alertPct}
          onChange={(e) => setAlertPct(Number(e.target.value) || 5)}
          className="w-16 rounded-control bg-raised px-2 py-1 text-ink"
          aria-label="Ngưỡng chuông (%)"
        />
        %
      </label>
      <div className="mt-2 flex gap-2">
        <button type="button" className="rounded-control bg-raised-hover px-3 py-1.5 text-sm text-ink" onClick={save}>
          {watched ? "Lưu" : "Theo dõi"}
        </button>
        {watched && (
          <button type="button" className="rounded bg-raised px-3 py-1.5 text-sm" onClick={unwatch}>
            Bỏ theo dõi
          </button>
        )}
      </div>
      {msg && <p className="mt-1 text-xs text-ink-muted">{msg}</p>}
    </Card>
  );
}
