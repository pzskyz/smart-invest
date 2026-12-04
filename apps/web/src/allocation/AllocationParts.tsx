import type { MyAllocationResponse } from "@smart-invest/shared";

const pct = (x: number): string => (x * 100).toFixed(1) + "%";


/** Lớp có dải 0–0 (vd cổ phiếu Mỹ): nhà đầu tư cá nhân tại VN không đầu tư trực tiếp được → ghi chú thay vì hiện dòng 0% */
export function NotInvestableNote({ ranges }: { ranges: Array<{ label: string; max: number }> }) {
  const none = ranges.filter((r) => r.max === 0);
  if (none.length === 0) return null;
  return (
    <p className="mt-2 text-xs text-ink-muted" data-testid="allocation-not-investable">
      Không có trong phân bổ: {none.map((r) => r.label).join(", ")} — nhà đầu tư cá nhân tại Việt Nam không đầu tư trực tiếp được loại tài sản này.
    </p>
  );
}

export function Metric({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded bg-raised p-3">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

/** Chỉ báo bối cảnh theo lớp — chỉ HIỂN THỊ + xem trước (chưa áp vào phân bổ). */
export function ContextSection({ d }: { d: MyAllocationResponse }) {
  const c = d.context!;
  const base = d.tilt.adjustedWeights;
  return (
    <div className="rounded-lg bg-panel p-4 text-ink" data-testid="allocation-context">
      <h2 className="text-lg font-semibold">Chỉ báo bối cảnh theo lớp tài sản</h2>
      <p className="mt-1 text-xs text-ink-muted">
        {c.activeCount === 0 ? "Hiện không chỉ báo nào vượt ngưỡng." : `${c.activeCount} chỉ báo đang vượt ngưỡng.`}{" "}
        {c.applied
          ? "Bạn đã bật áp chỉ báo trong hồ sơ: phần so với tài sản hiện có dùng cột “Nếu áp chỉ báo”."
          : c.enabled
            ? "Bạn đã bật áp chỉ báo; hiện không chỉ báo nào vượt ngưỡng nên phân bổ giữ nguyên."
            : "Đang chỉ để tham khảo (bật “Áp chỉ báo bối cảnh” trong #/profile để áp vào phân bổ)."}
      </p>
      <ul className="mt-3 space-y-2 text-sm">
        {c.indicators.map((i) => (
          <li key={i.id} className="rounded bg-raised p-2" data-testid={`context-${i.id}`} data-active={i.active}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">{i.label}</span>
              <span
                className={`rounded border px-2 py-0.5 text-xs ${i.active ? "border-caution-line bg-caution-panel text-caution" : "border-line-strong text-ink"}`}
              >
                {i.stale ? "Dữ liệu cũ" : i.active ? "Vượt ngưỡng" : "Trong ngưỡng"}
              </span>
            </div>
            <p className="mt-1 text-ink">{i.text}</p>
            <p className="mt-1 text-xs text-ink-subtle">{i.evidence}</p>
          </li>
        ))}
      </ul>
      {c.activeCount > 0 && (
        <table className="mt-3 w-full text-sm" data-testid="context-preview">
          <thead className="text-left text-xs text-ink-muted">
            <tr>
              <th className="py-1">Lớp</th>
              <th className="py-1 text-right">Hiện tại</th>
              <th className="py-1 text-right">Nếu áp chỉ báo</th>
            </tr>
          </thead>
          <tbody>
            {c.previewWeights.map((w) => (
              <tr key={w.assetClass} className="border-t border-line">
                <td className="py-1">{w.label}</td>
                <td className="py-1 text-right tabular-nums">{pct((base.find((b) => b.assetClass === w.assetClass)?.weight ?? 0) / 100)}</td>
                <td className="py-1 text-right tabular-nums">{pct(w.weight / 100)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="mt-2 text-xs text-ink-subtle">{c.disclaimer}</p>
    </div>
  );
}
