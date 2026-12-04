import { griBand } from "@smart-invest/shared";
import type { GriCurrent } from "../api";
import { Card } from "../ui";
import { DARK_BADGE, DARK_TEXT } from "./calc";

/**
 * GRI — Chỉ số rủi ro toàn cầu (B2-N14 — dải màu ngưỡng R16).
 *
 * Màu: bảng màu band đã có sẵn trong `calc.ts` (dark-theme, theo band.id).
 * Band là thang ĐỘ RỦI RO (An toàn → Khủng hoảng) — KHÔNG phải màu
 * đỏ/xanh ám chỉ lãi-lỗ, nên giữ nguyên để không lệch với GriPage/chuông
 * (cùng nguồn `griBand` trong packages/shared).
 */
export default function GriCard({ gri }: { gri: GriCurrent }) {
  const band = gri.value !== null ? griBand(gri.value) : null;
  return (
    <Card className="p-6" data-testid="gri-card">
      <div className="flex items-center justify-between">
        <p className="text-sm text-ink-muted">Chỉ số rủi ro toàn cầu (GRI)</p>
        {band ? (
          <span className={`rounded px-2 py-0.5 text-xs font-medium ${DARK_BADGE[band.id]}`}>
            {band.label}
          </span>
        ) : null}
      </div>
      {gri.stale === true ? (
        <p className="mt-2 text-xs text-caution" data-testid="gri-stale-label">
          ⚠️ dữ liệu cũ {gri.staleDays ?? "?"} phiên —{" "}
          {(gri.stalePillars ?? []).join(", ")}
        </p>
      ) : null}
      {gri.value === null ? (
        <p className="mt-2 text-lg text-ink-muted">Chưa có dữ liệu GRI — engine chưa chạy lần nào</p>
      ) : (
        <>
          <p className={`mt-1 text-4xl font-bold ${DARK_TEXT[band!.id]}`}>{gri.value.toFixed(1)}</p>
          <div className="mt-3 h-2 overflow-hidden rounded bg-raised">
            <div
              className="h-2 bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-500"
              style={{ width: "100%" }}
            />
          </div>
          <p className="mt-2 text-xs text-ink-subtle">
            Ngưỡng R16: &lt;26 xanh · 26–51 vàng · &gt;51 đỏ
            {gri.ts && ` · cập nhật ${new Date(gri.ts).toLocaleString("vi-VN")}`}
          </p>
        </>
      )}
    </Card>
  );
}
