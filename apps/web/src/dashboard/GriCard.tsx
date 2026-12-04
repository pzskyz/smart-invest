import { griBand } from "@smart-invest/shared";
import type { GriCurrent } from "../api";
import { Card } from "../ui";
import { bandBadge, bandText } from "../gri-band";

/**
 * GRI — Chỉ số rủi ro toàn cầu (B2-N14 — dải ngưỡng R16).
 *
 * Màu: `../gri-band` — MỘT nguồn duy nhất cho toàn web (GriPage + GriCard +
 * chuông), TRUNG TÍNH: mức nghiêm trọng nói bằng nhãn chữ + độ đậm, không
 * dùng đỏ/xanh lá (band là thang ĐỘ RỦI RO, không phải lãi/lỗ).
 */
export default function GriCard({ gri }: { gri: GriCurrent }) {
  const band = gri.value !== null ? griBand(gri.value) : null;
  return (
    <Card className="p-6" data-testid="gri-card">
      <div className="flex items-center justify-between">
        <p className="text-sm text-ink-muted">Chỉ số rủi ro toàn cầu (GRI)</p>
        {band ? (
          <span className={`rounded px-2 py-0.5 text-xs font-medium ${bandBadge(band.id)}`}>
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
          <p className={`mt-1 text-4xl font-bold ${bandText(band!.id)}`}>{gri.value.toFixed(1)}</p>
          <div className="mt-3 h-2 overflow-hidden rounded bg-raised">
            <div className="h-2 bg-ink-subtle" style={{ width: "100%" }} />
          </div>
          <p className="mt-2 text-xs text-ink-subtle">
            Ngưỡng R16: &lt;26 An toàn · 26–51 Cảnh giác · &gt;51 Nguy cơ cao/Khủng hoảng
            {gri.ts && ` · cập nhật ${new Date(gri.ts).toLocaleString("vi-VN")}`}
          </p>
        </>
      )}
    </Card>
  );
}
