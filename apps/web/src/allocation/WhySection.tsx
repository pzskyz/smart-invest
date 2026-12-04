import { Card } from "../ui";

export interface WhySectionProps {
  /** Các lý do giải thích con số (subject → text). */
  why: Array<{ subject: string; text: string }>;
  /** Mở tất cả các mục chi tiết hay không. */
  openAll: boolean;
  onToggleAll: () => void;
}

/**
 * WhySection — khối "Vì sao ra các con số này" (tách từ Allocation.tsx ở
 * si-ui-3 để file gọn). Mỗi lý do là 1 <details> — có thể mở từng mục.
 */
export default function WhySection({ why, openAll, onToggleAll }: WhySectionProps) {
  return (
    <Card className="p-4" data-testid="allocation-why">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Vì sao ra các con số này</h2>
        <button className="text-xs text-accent underline" onClick={onToggleAll}>
          {openAll ? "Đóng tất cả" : "Mở tất cả"}
        </button>
      </div>
      <div className="space-y-1">
        {why.map((w) => (
          <details key={w.subject} open={openAll} className="rounded bg-raised px-3 py-2 text-sm">
            <summary className="cursor-pointer font-medium">{w.subject}</summary>
            <p className="mt-1 text-ink">{w.text}</p>
          </details>
        ))}
      </div>
    </Card>
  );
}
