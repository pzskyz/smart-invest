import { useEffect, useState } from "react";
import type { MyAllocationGapResponse } from "@smart-invest/shared";
import { investorApi } from "./investorProfileApi.js";

// ── J4 — mục "So với tài sản hiện có" trong #/my-allocation ──
// Mọi con số/câu RENDER TỪ GET /api/my-allocation/gap. Chỉ nói về LOẠI tài sản,
// không tên sản phẩm, không lời khuyên giao dịch. Trạng thái luôn có chữ (không chỉ màu).

const vnd = (x: number): string => Math.round(x).toLocaleString("vi-VN") + " VND";
const pp = (x: number): string => x.toFixed(1) + "%";
const signedPoints = (x: number): string => (x > 0 ? "+" : "") + x.toFixed(1) + " điểm %";

const STATUS_TEXT = { in_band: "Trong dải", below: "Dưới dải", above: "Trên dải" } as const;
const STATUS_CLASS = {
  in_band: "text-emerald-300",
  below: "text-sky-300",
  above: "text-amber-300",
} as const;

export default function AllocationGapSection() {
  const [data, setData] = useState<MyAllocationGapResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    investorApi
      .myAllocationGap()
      .then((d) => {
        if (!cancelled) setData(d);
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
    <div className="rounded-lg bg-slate-900 text-slate-100 p-4" data-testid="gap-section">
      <h2 className="mb-1 text-lg font-semibold">So với tài sản hiện có</h2>
      <p className="mb-3 text-xs text-slate-400">
        Độ lệch so với phân bổ BẠN chọn — chỉ theo loại tài sản, dựa trên số liệu bạn đã nhập.
      </p>
      {loading && <p className="text-sm text-slate-400">Đang tải…</p>}
      {error && (
        <p role="alert" className="rounded bg-rose-900 px-3 py-2 text-sm text-rose-300">
          Lỗi: {error}
        </p>
      )}
      {data && <Body d={data} />}
    </div>
  );
}

function Body({ d }: { d: MyAllocationGapResponse }) {
  if (d.state === "empty") {
    return (
      <div data-testid="gap-empty" className="space-y-2 text-sm text-slate-300">
        <p>{d.importHint ?? "Chưa có tài sản để so sánh."}</p>
        <a href="#/import" className="inline-block rounded bg-emerald-600 px-4 py-2 text-sm font-medium text-white">
          Nhập tài sản / giao dịch
        </a>
        <Footer d={d} />
      </div>
    );
  }
  const flaggedText =
    d.flaggedCount > 0
      ? " · " + d.flaggedCount + " loại lệch > " + d.threshold + " điểm %"
      : " · không loại nào lệch quá ngưỡng";

  return (
    <>
      <p className="mb-2 rounded bg-slate-800 px-3 py-2 text-xs text-slate-300" data-testid="gap-basis">
        Giá trị dùng để so sánh: {d.valuationBasisLabel}
      </p>
      {d.state === "no_in_scope" ? (
        <p data-testid="gap-no-scope" className="mb-3 text-sm text-slate-300">
          Chưa có tài sản thuộc 5 loại trong phạm vi phân bổ (tiền gửi, vàng, cổ phiếu VN, cổ phiếu Mỹ, crypto) nên
          chưa so sánh được. Các khoản bên dưới nằm ngoài phạm vi và được hiển thị riêng.
        </p>
      ) : (
        <>
          <p className="mb-2 text-sm text-slate-300" data-testid="gap-summary">
            Mẫu số (tổng 5 loại trong phạm vi): <span className="font-semibold tabular-nums">{vnd(d.denominatorVND)}</span>
            {flaggedText}
          </p>
          {d.tiltApplied && (
            <p className="mb-2 text-xs text-slate-400" data-testid="gap-tilt-note">
              Dải đã dịch theo nghiêng GRI hiện tại (xem mục nghiêng phía trên).
            </p>
          )}
          <table className="w-full text-sm" data-testid="gap-table">
            <thead className="text-left text-slate-400">
              <tr>
                <th className="py-1">Loại tài sản</th>
                <th className="py-1 text-right">Hiện có</th>
                <th className="py-1 text-right">Hiện tại</th>
                <th className="py-1 text-right">Dải</th>
                <th className="py-1 text-right">Lệch</th>
                <th className="py-1 pl-3">Hiện tại so với dải</th>
              </tr>
            </thead>
            <tbody>
              {d.layers.map((l) => (
                <tr key={l.assetClass} className="border-t border-slate-800" data-testid={"gap-row-" + l.assetClass}>
                  <td className="py-1.5">{l.label}</td>
                  <td className="py-1.5 text-right tabular-nums">{vnd(l.amountVND)}</td>
                  <td className="py-1.5 text-right tabular-nums">{pp(l.currentPct)}</td>
                  <td className="py-1.5 text-right tabular-nums">
                    {l.range.min.toFixed(0)}–{l.range.max.toFixed(0)}%
                  </td>
                  <td className="py-1.5 text-right tabular-nums">
                    <span className={STATUS_CLASS[l.status]}>{STATUS_TEXT[l.status]}</span>
                    {l.status !== "in_band" && <span className="text-slate-300"> ({signedPoints(l.gapPoints)})</span>}
                    {l.flagged && (
                      <span className="ml-1 rounded bg-amber-900 px-1.5 py-0.5 text-xs text-amber-200" data-testid={"gap-flag-" + l.assetClass}>
                        ⚠ lệch &gt; {d.threshold} điểm %
                      </span>
                    )}
                  </td>
                  <td className="w-44 py-1.5 pl-3">
                    <div
                      className="relative h-2 rounded bg-slate-800"
                      role="img"
                      aria-label={
                        l.label + ": hiện tại " + pp(l.currentPct) + ", dải " + l.range.min.toFixed(0) + " đến " + l.range.max.toFixed(0) + " phần trăm, " + STATUS_TEXT[l.status]
                      }
                    >
                      <div
                        className="absolute h-2 rounded bg-emerald-800"
                        style={{ left: l.range.min + "%", width: Math.max(0, l.range.max - l.range.min) + "%" }}
                      />
                      <div
                        className="absolute -top-0.5 h-3 w-1 rounded bg-white"
                        style={{ left: "calc(" + Math.min(100, Math.max(0, l.currentPct)) + "% - 2px)" }}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="mt-3 space-y-2 text-sm" data-testid="gap-messages">
            {d.layers
              .filter((l) => l.flagged)
              .map((l) => (
                <li key={l.assetClass} className="rounded bg-slate-800 px-3 py-2 text-slate-300">
                  {l.message}
                </li>
              ))}
          </ul>
        </>
      )}
      <Footer d={d} />
    </>
  );
}

function Footer({ d }: { d: MyAllocationGapResponse }) {
  return (
    <>
      {d.outside.length > 0 && (
        <div className="mt-3 rounded bg-slate-800 p-3 text-sm" data-testid="gap-outside">
          <p className="font-medium">Ngoài phạm vi phân bổ (hiển thị riêng, không tính vào mẫu số)</p>
          <ul className="mt-1 space-y-0.5 text-slate-300">
            {d.outside.map((o) => (
              <li key={o.group} className="tabular-nums">
                {o.label}: {vnd(o.amountVND)}
              </li>
            ))}
          </ul>
        </div>
      )}
      {d.liabilities.amountVND > 0 && (
        <p className="mt-2 rounded bg-slate-800 p-3 text-sm text-slate-300" data-testid="gap-liabilities">
          Nợ phải trả: <span className="tabular-nums">{vnd(d.liabilities.amountVND)}</span> — hiển thị riêng, KHÔNG trừ vào
          mẫu số.
        </p>
      )}
      {d.warnings.length > 0 && (
        <div className="mt-2 rounded bg-slate-800 p-3 text-sm text-amber-200" data-testid="gap-warnings">
          <p className="font-medium">⚠ {d.warnings.length} khoản có tiền tệ ngoài danh sách hỗ trợ</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-300">
            {d.warnings.map((w) => (
              <li key={w.itemId}>
                {w.itemName}: tiền tệ "{w.storedCurrency ?? "trống"}" — tạm tính như {w.usedCurrency}. {w.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
      {d.unpriced && (
        <p className="mt-2 rounded bg-slate-800 p-3 text-sm text-slate-300" data-testid="gap-unpriced">
          {d.unpriced.count} tài sản chưa định giá được ({d.unpriced.reason}) — tách riêng, không tính vào mẫu số.
        </p>
      )}
      <details className="mt-3 rounded bg-slate-800 px-3 py-2 text-sm" data-testid="gap-why">
        <summary className="cursor-pointer font-medium">Vì sao ra các con số này</summary>
        <div className="mt-2 space-y-2">
          {d.why.map((w) => (
            <div key={w.subject}>
              <p className="font-medium">{w.subject}</p>
              <p className="text-slate-300">{w.text}</p>
            </div>
          ))}
          <p className="font-medium">Bảng quy loại tài sản</p>
          <ul className="list-disc space-y-0.5 pl-5 text-slate-300" data-testid="gap-mapping">
            {d.mapping.map((m) => (
              <li key={m.assetClassCode + m.currency}>
                {m.assetClassCode} ({m.currency}) → {m.to}
              </li>
            ))}
          </ul>
        </div>
      </details>
      <p className="mt-2 text-xs text-amber-200" data-testid="gap-disclaimer">
        ⚠️ {d.disclaimer}
      </p>
    </>
  );
}
