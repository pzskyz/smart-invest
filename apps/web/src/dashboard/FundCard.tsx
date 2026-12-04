import { Card } from "../ui";
import { FORMAT_VND, fundRingClass } from "./calc";

export interface EmergencyFund {
  liquidityBalance: number;
  monthlySpend: number;
  months: number;
}

/**
 * G4: Quỹ dự phòng 6 tháng (B3-N18) — ring + tooltip minh bạch.
 *
 * Màu ring/text theo mức độ (đủ / trung bình / thiếu) — dùng bảng màu
 * band sẵn có trong `calc.ts` (không phải màu đỏ/xanh ám chỉ lãi-lỗ).
 */
export default function FundCard({ emergencyFund }: { emergencyFund: EmergencyFund }) {
  return (
    <Card className="p-6" data-testid="fund-ring">
      <div className="flex items-center justify-between">
        <p className="text-sm text-ink-muted">Quỹ dự phòng</p>
        {emergencyFund.months !== Infinity && (
          <span
            className={`rounded px-2 py-0.5 text-xs font-medium ${fundRingClass(emergencyFund.months).text}`}
            data-testid="fund-months"
          >
            {emergencyFund.months.toFixed(1)} tháng
          </span>
        )}
      </div>
      {emergencyFund.monthlySpend <= 0 ? (
        <p className="mt-2 text-lg text-ink-muted">
          Chưa đủ dữ liệu chi tiêu (cần giao dịch withdraw/fee trong 3 tháng qua)
        </p>
      ) : (
        <>
          <p className={`mt-1 text-3xl font-bold ${fundRingClass(emergencyFund.months).text}`}>
            {emergencyFund.months.toFixed(1)} / 6 tháng
          </p>
          <p className={`mt-1 text-sm font-medium ${fundRingClass(emergencyFund.months).text}`}>
            {fundRingClass(emergencyFund.months).label}
          </p>
          <svg
            viewBox="0 0 120 120"
            className="mt-3 h-24 w-24"
            role="img"
            aria-label="Ring quỹ dự phòng"
            data-testid="fund-ring-svg"
          >
            <circle cx="60" cy="60" r="50" fill="none" stroke="#334155" strokeWidth="10" />
            <circle
              cx="60"
              cy="60"
              r="50"
              fill="none"
              stroke="currentColor"
              className={fundRingClass(emergencyFund.months).ring}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={`${Math.min(emergencyFund.months / 6, 1) * 314} 314`}
              transform="rotate(-90 60 60)"
            />
          </svg>
          <p
            className="mt-2 text-xs text-ink-subtle"
            data-testid="fund-tooltip"
            title="Cách tính: số dư thanh khoản (Tiền mặt/Tiết kiệm) ÷ chi tiêu TB 3 tháng gần nhất. Chi tiêu = withdraw + fee; KHÔNG tính buy (đầu tư), KHÔNG tính lãi/cổ tức (không phải thanh khoản)."
          >
            Số dư thanh khoản: {FORMAT_VND.format(emergencyFund.liquidityBalance)} · Chi TB/tháng:{" "}
            {FORMAT_VND.format(emergencyFund.monthlySpend)} · Nguyên tắc: đủ 6 tháng chi tiêu
          </p>
        </>
      )}
    </Card>
  );
}
