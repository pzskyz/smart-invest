/**
 * B3-N41 — N6/F3: card "Tổng hợp tuần" (collapsible) — render digest từ
 * engine weekly-digest (gọi qua POST /api/weekly-digest route mỏng tại
 * Dashboard). KHÔNG gửi email — in-app only.
 */

import { useState } from "react";
import { Button, Card, Disclaimer } from "./ui";
import type { WeeklyDigestData } from "./dashboard/types";

export default function WeeklyDigestCard({ digest }: { digest: WeeklyDigestData }) {
  const [open, setOpen] = useState(false);
  return (
    <Card className="p-4" data-testid="weekly-digest">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Tổng hợp tuần {digest.weekOf}</h2>
        <Button variant="secondary" size="sm" onClick={() => setOpen((o) => !o)} data-testid="digest-toggle">
          {open ? "Thu gọn" : "Mở rộng"}
        </Button>
      </div>
      {open && (
        <div className="mt-3 space-y-3 text-sm" data-testid="digest-body">
          {digest.sections.map((sec) => (
            <div key={sec.title}>
              <p className="font-medium text-ink">{sec.title}</p>
              <ul className="mt-1 space-y-0.5 text-xs text-ink-muted">
                {sec.lines.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            </div>
          ))}
          <Disclaimer data-testid="digest-disclaimer">
            {digest.disclaimer} — in-app only, KHÔNG gửi email.
          </Disclaimer>
        </div>
      )}
    </Card>
  );
}
