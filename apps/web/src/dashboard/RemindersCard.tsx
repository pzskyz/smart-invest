import { Button, Card, Disclaimer } from "../ui";
import type { ValuationRemindersData } from "./types";

export interface RemindersCardProps {
  data: ValuationRemindersData;
  /** Mở form định giá lại cho tài sản này. */
  onRevalue: (itemId: number) => void;
}

/**
 * B3-N38: Nhắc định giá lại — in-app only, KHÔNG email/push.
 * Disclaimer luôn hiện (không gập/ẩn sau tab).
 */
export default function RemindersCard({ data, onRevalue }: RemindersCardProps) {
  return (
    <Card className="p-4" data-testid="valuation-reminders">
      <h2 className="mb-1 text-lg font-semibold">Nhắc định giá lại</h2>
      <p className="mb-3 text-xs text-ink-subtle">
        Tài sản định giá tay (BĐS/đồ quý...) — chu kỳ gợi ý {data.cycleDays} ngày kể từ lần định giá gần nhất.
      </p>
      {data.reminders.length === 0 ? (
        <p className="text-sm text-ink-muted">Không có tài sản định giá tay nào — thêm ở trang Assets.</p>
      ) : (
        <ul className="space-y-1 text-sm">
          {data.reminders.map((r) => (
            <li
              key={r.itemId}
              className={`flex items-center justify-between rounded-control px-3 py-2 ${
                r.overdue ? "bg-caution-panel" : "bg-raised"
              }`}
              data-testid={`reminder-${r.itemId}`}
            >
              <span>
                {r.name}
                {r.overdue ? (
                  <span className="ml-2 text-xs font-bold text-caution">
                    quá {r.daysSince} ngày chưa định giá
                  </span>
                ) : null}
                {!r.overdue && r.daysSince !== null ? (
                  <span className="ml-2 text-xs text-ink-muted">{r.daysSince} ngày trước</span>
                ) : null}
              </span>
              <Button variant="secondary" size="sm" onClick={() => onRevalue(r.itemId)}>
                Định giá lại
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Disclaimer className="mt-2" data-testid="reminders-disclaimer">
        {data.disclaimer} — nhắc in-app, KHÔNG gửi email/push.
      </Disclaimer>
    </Card>
  );
}
