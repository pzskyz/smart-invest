import { useState } from "react";
import WeeklyDigestCard from "./WeeklyDigestCard";
import SavingsCompareCard from "./SavingsCompareCard";
import InvestorProfileCard from "./InvestorProfileCard";
import { http, API_BASE_URL } from "./api";
import { Card, PageHeader } from "./ui";
import AllocationCard from "./dashboard/AllocationCard";
import AssetListCard from "./dashboard/AssetListCard";
import FundCard from "./dashboard/FundCard";
import GriCard from "./dashboard/GriCard";
import RemindersCard from "./dashboard/RemindersCard";
import RevaluationModal from "./dashboard/RevaluationModal";
import TotalValueCard from "./dashboard/TotalValueCard";
import { useDashboardData } from "./dashboard/useDashboardData";

// Hàm thuần + định dạng: dashboard/calc.ts (re-export giữ tương thích import cũ)
export { FORMAT_VND, emergencyFundMonths, fundRingClass } from "./dashboard/calc";

export default function Dashboard({
  userId,
  username,
}: {
  userId: string;
  username?: string;
}) {
  const data = useDashboardData(userId);
  const [revalModalFor, setRevalModalFor] = useState<number | null>(null);
  const [revalPrice, setRevalPrice] = useState("");
  const [revalError, setRevalError] = useState<string | null>(null);
  const [revalBusy, setRevalBusy] = useState(false);

  // B3-N38: ghi revaluation qua POST transactions (type 'revaluation', qty=1,
  // price = tổng giá trị mới) → đóng modal + nạp lại reminders
  async function submitRevaluation(itemId: number): Promise<void> {
    const priceNum = Number(revalPrice.replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setRevalError("Giá mới phải là số > 0");
      return;
    }
    setRevalBusy(true);
    setRevalError(null);
    try {
      await http(
        `${API_BASE_URL}/api/asset-items/${itemId}/transactions`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            type: "revaluation",
            qty: "1",
            price: String(priceNum),
            date: new Date().toISOString().slice(0, 10),
            note: "Định giá lại tay (modal Dashboard)",
          }),
        },
      );
      setRevalModalFor(null);
      setRevalPrice("");
      // nạp lại reminders + items/tx (giá trị mới hiện ở danh sách tài sản)
      const d = await http<{
        reminders: Array<{
          itemId: number;
          name: string;
          lastValuedAt: string | null;
          daysSince: number | null;
          overdue: boolean;
        }>;
        cycleDays: number;
        disclaimer: string;
      }>(`${API_BASE_URL}/api/valuation-reminders?userId=${encodeURIComponent(userId)}`);
      if (d && Array.isArray(d.reminders)) data.setReminders(d);
    } catch (e) {
      setRevalError(e instanceof Error ? e.message : String(e));
    } finally {
      setRevalBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-canvas px-4 py-8 text-ink">
      <div className="mx-auto mb-6 max-w-4xl">
        <PageHeader
          title="Tổng quan tài sản"
          description={`Người dùng: ${username ?? userId.slice(0, 8)} · ${data.groups.length} nhóm · ${data.items.length} tài sản`}
        />
        {data.error ? (
          <p className="mt-2 rounded-control border border-caution-line bg-caution-panel px-3 py-1 text-caution">
            Lỗi: {data.error}
          </p>
        ) : null}
      </div>

      <section className="mx-auto max-w-4xl space-y-6">
        {/* GRI hiện tại (B2-N14 — dải màu ngưỡng R16) */}
        <GriCard gri={data.gri} />

        {/* G4: Quỹ dự phòng 6 tháng (B3-N18) — ring + tooltip minh bạch */}
        <FundCard emergencyFund={data.emergencyFund} />

        {/* Tổng giá trị — B3-N32 + si-market-valuation (dashboard/TotalValueCard) */}
        <TotalValueCard
          summary={data.summary}
          totalValue={data.totalValue}
          anyAutoValued={data.anyAutoValued}
          onMarket={(market) => data.setSummary((s) => (s ? { ...s, market } : s))}
        />

        {/* J5b: hồ sơ nhà đầu tư — bậc hiện tại hoặc CTA làm bảng hỏi */}
        <InvestorProfileCard />

        {/* B3-N37: Lãi suất sổ tiết kiệm — card riêng SavingsCompareCard */}
        {data.savings && <SavingsCompareCard savings={data.savings} />}

        {/* B3-N41: Tổng hợp tuần — collapsible (component riêng WeeklyDigestCard) */}
        {data.digest && <WeeklyDigestCard digest={data.digest} />}

        {/* B3-N38: Nhắc định giá lại — in-app only, KHÔNG email/push */}
        {data.reminders ? (
          <RemindersCard
            data={data.reminders}
            onRevalue={(itemId) => {
              setRevalModalFor(itemId);
              setRevalPrice("");
              setRevalError(null);
            }}
          />
        ) : null}

        {/* Modal định giá lại — B3-N38 */}
        {revalModalFor !== null ? (
          <RevaluationModal
            value={revalPrice}
            onValueChange={setRevalPrice}
            error={revalError}
            busy={revalBusy}
            onSubmit={() => void submitRevaluation(revalModalFor)}
            onCancel={() => setRevalModalFor(null)}
          />
        ) : null}

        {/* Bảng phân bổ asset class */}
        <Card className="p-4">
          <AllocationCard allocation={data.allocation} />
        </Card>

        {/* Danh sách tài sản gọn */}
        <AssetListCard valuations={data.valuations} classes={data.classes} />
      </section>
    </main>
  );
}
