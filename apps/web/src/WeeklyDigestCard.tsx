/**
 * B3-N41 — N6/F3: card "Tổng hợp tuần" (collapsible) — render digest từ
 * engine weekly-digest (gọi qua POST /api/weekly-digest route mỏng tại
 * Dashboard). KHÔNG gửi email — in-app only.
 */

import { useState } from "react";

export interface WeeklyDigestData {
  weekOf: string;
  sections: Array<{ title: string; lines: string[] }>;
  disclaimer: string;
}

export default function WeeklyDigestCard({ digest }: { digest: WeeklyDigestData }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg bg-slate-900 p-4" data-testid="weekly-digest">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Tổng hợp tuần {digest.weekOf}</h2>
        <button
          type="button"
          className="rounded bg-slate-700 px-2 py-1 text-xs hover:bg-slate-600"
          onClick={() => setOpen((o) => !o)}
          data-testid="digest-toggle"
        >
          {open ? "Thu gọn" : "Mở rộng"}
        </button>
      </div>
      {open && (
        <div className="mt-3 space-y-3 text-sm" data-testid="digest-body">
          {digest.sections.map((sec) => (
            <div key={sec.title}>
              <p className="font-medium text-slate-300">{sec.title}</p>
              <ul className="mt-1 space-y-0.5 text-xs text-slate-400">
                {sec.lines.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            </div>
          ))}
          <p className="text-xs text-amber-500" data-testid="digest-disclaimer">
            ⚠️ {digest.disclaimer} — in-app only, KHÔNG gửi email.
          </p>
        </div>
      )}
    </div>
  );
}
