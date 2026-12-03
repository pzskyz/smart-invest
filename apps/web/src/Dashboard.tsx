import { useEffect, useMemo, useState } from "react";
import WeeklyDigestCard from "./WeeklyDigestCard";
import SavingsCompareCard from "./SavingsCompareCard";
import NotificationCenter from "./NotificationCenter";
import InvestorProfileCard from "./InvestorProfileCard";
import { griBand, type MyAllocationGapResponse, type WatchlistResponse } from "@smart-invest/shared";
import { investorApi } from "./investorProfileApi.js";
import {
  api,
  fetchGriCurrent,
  http,
  API_BASE_URL,
  type AssetClass,
  type AssetGroup,
  type AssetItemWithPrice,
  type GriCurrent,
  type Transaction,
} from "./api";
import TotalValueCard from "./dashboard/TotalValueCard";
import type { PortfolioSummary } from "./dashboard/types";
import { DARK_BADGE, DARK_TEXT, FORMAT_VND, emergencyFundMonths, fundRingClass, itemValueFromTx, qtyHeldFromTx, type ItemValuation } from "./dashboard/calc";

// Hàm thuần + định dạng: dashboard/calc.ts (re-export giữ tương thích import cũ)
export { FORMAT_VND, emergencyFundMonths, fundRingClass } from "./dashboard/calc";

export default function Dashboard({
  userId,
  username,
}: {
  userId: string;
  username?: string;
}) {
  const [classes, setClasses] = useState<AssetClass[]>([]);
  const [groups, setGroups] = useState<AssetGroup[]>([]);
  const [items, setItems] = useState<AssetItemWithPrice[]>([]);
  const [txsByItem, setTxsByItem] = useState<Record<number, Transaction[]>>({});
  const [gri, setGri] = useState<GriCurrent>({ value: null, ts: null });
  // B3-N45 L5: lịch sử GRI cho chuông theo sự kiện (route /api/gri/history có
  // sẵn B3-N13 — KHÔNG API mới); fail → undefined, chuông bỏ GRI items.
  const [griHistory, setGriHistory] = useState<Array<{ date: string; gri: number }> | null>(null);
  const [summary, setSummary] = useState<PortfolioSummary | null>(null);
  // B3-N37: so lãi suất sổ tiết kiệm — chỉ thông tin, KHÔNG khuyến nghị chuyển
  const [savings, setSavings] = useState<{
    holdings: Array<{ name: string; amount: number; estInterest12m: number }>;
    best: { bank: string; term: string; rate: number };
    table: Array<{ bank: string; term3m: number; term6m: number; term12m: number }>;
    updatedAt: string;
    source: string;
    disclaimer: string;
  } | null>(null);
  // B3-N38: nhắc định giá lại tài sản manual — in-app only (KHÔNG email/push)
  const [reminders, setReminders] = useState<{
    reminders: Array<{
      itemId: number;
      name: string;
      className?: string;
      lastValuedAt: string | null;
      daysSince: number | null;
      overdue: boolean;
    }>;
    cycleDays: number;
    disclaimer: string;
  } | null>(null);
  const [revalModalFor, setRevalModalFor] = useState<number | null>(null);
  const [revalPrice, setRevalPrice] = useState("");
  const [revalError, setRevalError] = useState<string | null>(null);
  const [revalBusy, setRevalBusy] = useState(false);
  // B3-N41: weekly digest in-app — POST các mảnh đã fetch lên route mỏng
  // (engine backtest ở API, KHÔNG kéo vào bundle web) → render collapsible
  const [digest, setDigest] = useState<{
    weekOf: string;
    sections: Array<{ title: string; lines: string[] }>;
    disclaimer: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Nhắc cân bằng lại (chuông F4): so tài sản với phân bổ đã chọn — chưa có hồ sơ / lỗi → không nhắc
  const [allocGap, setAllocGap] = useState<MyAllocationGapResponse | null>(null);
  const [watchEvents, setWatchEvents] = useState<WatchlistResponse["events"]>([]);
  useEffect(() => {
    let cancelled = false;
    investorApi
      .myAllocationGap()
      .then((g) => {
        if (!cancelled) setAllocGap(g);
      })
      .catch(() => undefined);
    investorApi
      .watchlist()
      .then((w) => {
        if (!cancelled && w && Array.isArray(w.events)) setWatchEvents(w.events);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    let cancelled = false;
    // GRI fetch song song NGAY từ đầu (promise chia sẻ — weekly-digest await
    // để lấy value; B2-N14 lỗi/null không crash)
    const griPromise = fetchGriCurrent().then((g) => {
      if (!cancelled) setGri(g);
      return g;
    });
    void griPromise.catch(() => undefined);
    // B3-N45 L5: history cho chuông sự kiện — fail im lặng (chuông bỏ GRI items)
    http<{ rows?: Array<{ date: string; gri: number }> }>(
      `${API_BASE_URL}/api/gri/history`,
    )
      .then((d) => {
        if (!cancelled && Array.isArray(d.rows)) setGriHistory(d.rows);
      })
      .catch(() => {
        // history fail → chuông không sinh GRI items (không nhiễu)
      });
    (async () => {
      try {
        // Lấy items 1 lần qua endpoint ?userId= (B2-N07) thay vì lặp theo group.
        const [cls, grps, allItems] = await Promise.all([
          api.listAssetClasses(),
          api.listAssetGroups(userId),
          api.listAssetItemsByUser(userId),
        ]);
        if (cancelled) return;
        setClasses(cls);
        setGroups(grps);
        setItems(allItems);

        // Lấy giao dịch cho mỗi item (vẫn cần để fallback + hiển thị giao dịch gần nhất).
        const txEntries = await Promise.all(
          allItems.map(async (it) => [it.id, await api.listTransactions(it.id)] as const),
        );
        if (cancelled) return;
        setTxsByItem(Object.fromEntries(txEntries));

        // B3-N32: summary quy đổi đa tiền tệ từ API (totalVND + breakdown)
        // (giữ bản local để weekly-digest POST dùng — state closure còn null)
        const captured: {
          summary?: PortfolioSummary;
          savings?: { holdings: Array<{ name: string; amount: number; estInterest12m: number }>; best: { bank: string; term: string; rate: number }; table: Array<{ bank: string; term3m: number; term6m: number; term12m: number }>; updatedAt: string; source: string; disclaimer: string };
          reminders?: { reminders: Array<{ itemId: number; name: string; className?: string; lastValuedAt: string | null; daysSince: number | null; overdue: boolean }>; cycleDays: number; disclaimer: string };
        } = {};
        await http<PortfolioSummary>(
          `${API_BASE_URL}/api/portfolio/summary?userId=${encodeURIComponent(userId)}`,
        )
          .then((d) => {
            // Guard shape: API trả đủ byCurrency array mới set — tránh crash render
            if (!cancelled && d && Array.isArray(d.byCurrency)) {
              captured.summary = d;
              setSummary(d);
            }
          })
          .catch(() => {
            // summary fail → fallback cộng ngang cũ (totalValue từ transactions)
          });

        // B3-N37: lãi suất sổ tiết kiệm so thị trường — fail im lặng (không
        // chặn trang), guard shape Array.isArray(table)
        await http<{
          holdings: Array<{ name: string; amount: number; estInterest12m: number }>;
          best: { bank: string; term: string; rate: number };
          table: Array<{ bank: string; term3m: number; term6m: number; term12m: number }>;
          updatedAt: string;
          source: string;
          disclaimer: string;
        }>(
          `${API_BASE_URL}/api/savings-compare?userId=${encodeURIComponent(userId)}`,
        )
          .then((d) => {
            if (!cancelled && d && Array.isArray(d.table)) {
              captured.savings = d;
              setSavings(d);
            }
          })
          .catch(() => {
            // savings-compare fail → không render section (trang vẫn sống)
          });

        // B3-N38: reminders định giá lại — fail im lặng, guard shape
        await http<{
          reminders: Array<{
            itemId: number;
            name: string;
            className?: string;
            lastValuedAt: string | null;
            daysSince: number | null;
            overdue: boolean;
          }>;
          cycleDays: number;
          disclaimer: string;
        }>(
          `${API_BASE_URL}/api/valuation-reminders?userId=${encodeURIComponent(userId)}`,
        )
          .then((d) => {
            if (!cancelled && d && Array.isArray(d.reminders)) {
              captured.reminders = d;
              setReminders(d);
            }
          })
          .catch(() => {
            // reminders fail → không render section (trang vẫn sống)
          });

        // B3-N41: weekly digest — POST các mảnh đã có lên route mỏng (engine ở
        // API — không kéo backtest vào bundle web); fail im lặng, guard shape
        const griNow = await griPromise;
        await http<{
          weekOf: string;
          sections: Array<{ title: string; lines: string[] }>;
          disclaimer: string;
        }>(
          `${API_BASE_URL}/api/weekly-digest`,
          {
            method: "POST",
            body: JSON.stringify({
              portfolioSummary: captured.summary ?? null,
              griCurrent: griNow ? { value: griNow.value, date: griNow.ts } : null,
              reminders: captured.reminders?.reminders ?? null,
              savingsBest: captured.savings?.best ?? null,
            }),
          },
        )
          .then((d) => {
            if (!cancelled && d && Array.isArray(d.sections)) setDigest(d);
          })
          .catch(() => {
            // digest fail → không render card (trang vẫn sống)
          });
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const valuations: ItemValuation[] = useMemo(() => {
    return items.map((item) => {
      const txs = txsByItem[item.id] ?? [];
      const last = txs.length > 0 ? txs[txs.length - 1] : undefined;
      // latestPrice (B2-N08): nếu có snapshot → định giá theo qty * latestPrice;
      // nếu null → fallback giá trị tính từ transactions.
      const latest = item.latestPrice === null ? null : Number(item.latestPrice);
      let value: number;
      let autoValued: boolean;
      if (item.valuationMode === "cashflow") {
        // Tài sản dòng tiền (cho thuê, cho vay, điện mặt trời...):
        // không mark-to-market — "giá trị" = vốn gốc + tổng dòng tiền đã thu (semi-honest: capital returned).
        value = itemValueFromTx(txs);
        autoValued = false;
      } else if (latest !== null && Number.isFinite(latest)) {
        value = qtyHeldFromTx(txs) * latest;
        autoValued = true;
      } else {
        value = itemValueFromTx(txs);
        autoValued = false;
      }
      return { item, value, lastTx: last, autoValued };
    });
  }, [items, txsByItem]);

  const totalValue = valuations.reduce((s, v) => s + v.value, 0);
  const anyAutoValued = valuations.some((v) => v.autoValued);

  // Phân bổ theo asset class
  const allocation = useMemo(() => {
    const byClass = new Map<number, number>();
    for (const v of valuations) {
      byClass.set(v.item.classId, (byClass.get(v.item.classId) ?? 0) + v.value);
    }
    return classes
      .map((c) => {
        const value = byClass.get(c.id) ?? 0;
        return {
          class: c,
          value,
          pct: totalValue > 0 ? (value / totalValue) * 100 : 0,
        };
      })
      .filter((row) => row.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [valuations, classes, totalValue]);

  // ── G4: Quỹ dự phòng (B3-N18) — chi TB 3 tháng vs thanh khoản ──
  const emergencyFund = useMemo(() => {
    const cashClass = classes.find((c) => c.code === "cash");
    const cashClassId = cashClass?.id;
    const liquidityBalance = cashClassId
      ? valuations
          .filter((v) => v.item.classId === cashClassId)
          .reduce((s, v) => s + v.value, 0)
      : 0;

    const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000;
    let spend90 = 0;
    for (const txs of Object.values(txsByItem)) {
      for (const tx of txs) {
        if (tx.type !== "withdraw" && tx.type !== "fee") continue;
        const t = new Date(tx.date).getTime();
        if (Number.isFinite(t) && t >= cutoff) spend90 += Number(tx.qty) * Number(tx.price);
      }
    }
    const monthlySpend = spend90 / 3;
    const months = emergencyFundMonths(monthlySpend, liquidityBalance);
    return { liquidityBalance, monthlySpend, months };
  }, [valuations, classes, txsByItem]);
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
      if (d && Array.isArray(d.reminders)) setReminders(d);
    } catch (e) {
      setRevalError(e instanceof Error ? e.message : String(e));
    } finally {
      setRevalBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-8 text-slate-100">
      <header className="mx-auto mb-6 max-w-4xl">
        <h1 className="text-3xl font-bold tracking-tight">Tổng quan tài sản</h1>
        <p className="mt-1 text-xs text-slate-500">
          Người dùng: <span className="font-medium">{username ?? userId.slice(0, 8)}</span> · {groups.length} nhóm ·{" "}
          {items.length} tài sản
        </p>
        {error && (
          <p className="mt-2 rounded bg-rose-900/40 px-3 py-1 text-rose-300">Lỗi: {error}</p>
        )}
        <div className="mt-3 flex justify-end">
          <NotificationCenter
            userId={userId}
            griHistory={griHistory ?? undefined}
            griStale={
              gri.stale === true
                ? {
                    stale: gri.stale,
                    staleDays: gri.staleDays,
                    stalePillars: gri.stalePillars,
                  }
                : undefined
            }
            reminders={reminders?.reminders ?? []}
            digestWeekOf={digest?.weekOf ?? null}
            allocationGap={allocGap}
            watchEvents={watchEvents}
          />
        </div>
      </header>

      <section className="mx-auto max-w-4xl space-y-6">
        {/* GRI hiện tại (B2-N14 — dải màu ngưỡng R16) */}
        <div className="rounded-lg bg-slate-900 p-6" data-testid="gri-card">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-400">Chỉ số rủi ro toàn cầu (GRI)</p>
            {gri.value !== null && (
              <span className={`rounded px-2 py-0.5 text-xs font-medium ${DARK_BADGE[griBand(gri.value).id]}`}>
                {griBand(gri.value).label}
              </span>
            )}
          </div>
          {gri.stale === true && (
            <p className="mt-2 text-xs text-amber-500" data-testid="gri-stale-label">
              ⚠️ dữ liệu cũ {gri.staleDays ?? "?"} phiên —{" "}
              {(gri.stalePillars ?? []).join(", ")}
            </p>
          )}
          {gri.value === null ? (
            <p className="mt-2 text-lg text-slate-500">Chưa có dữ liệu GRI — engine chưa chạy lần nào</p>
          ) : (
            <>
              <p className={`mt-1 text-4xl font-bold ${DARK_TEXT[griBand(gri.value).id]}`}>
                {gri.value.toFixed(1)}
              </p>
              <div className="mt-3 h-2 overflow-hidden rounded bg-slate-800">
                <div className="h-2 bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-500" style={{ width: "100%" }} />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Ngưỡng R16: &lt;26 xanh · 26–51 vàng · &gt;51 đỏ
                {gri.ts && ` · cập nhật ${new Date(gri.ts).toLocaleString("vi-VN")}`}
              </p>
            </>
          )}
        </div>

        {/* G4: Quỹ dự phòng 6 tháng (B3-N18) — ring + tooltip minh bạch */}
        <div className="rounded-lg bg-slate-900 p-6" data-testid="fund-ring">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-400">Quỹ dự phòng</p>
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
            <p className="mt-2 text-lg text-slate-500">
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
                className="mt-2 text-xs text-slate-500"
                data-testid="fund-tooltip"
                title="Cách tính: số dư thanh khoản (Tiền mặt/Tiết kiệm) ÷ chi tiêu TB 3 tháng gần nhất. Chi tiêu = withdraw + fee; KHÔNG tính buy (đầu tư), KHÔNG tính lãi/cổ tức (không phải thanh khoản)."
              >
                Số dư thanh khoản: {FORMAT_VND.format(emergencyFund.liquidityBalance)} · Chi
                TB/tháng: {FORMAT_VND.format(emergencyFund.monthlySpend)} · Nguyên tắc: đủ 6 tháng
                chi tiêu
              </p>
            </>
          )}
        </div>

        {/* Tổng giá trị — B3-N32 + si-market-valuation (dashboard/TotalValueCard) */}
        <TotalValueCard
          summary={summary}
          totalValue={totalValue}
          anyAutoValued={anyAutoValued}
          onMarket={(market) => setSummary((s) => (s ? { ...s, market } : s))}
        />

        {/* J5b: hồ sơ nhà đầu tư — bậc hiện tại hoặc CTA làm bảng hỏi */}
        <InvestorProfileCard />

        {/* B3-N37: Lãi suất sổ tiết kiệm — card riêng SavingsCompareCard */}
        {savings && <SavingsCompareCard savings={savings} />}

        {/* B3-N41: Tổng hợp tuần — collapsible (component riêng WeeklyDigestCard) */}
        {digest && <WeeklyDigestCard digest={digest} />}

        {/* B3-N38: Nhắc định giá lại — in-app only, KHÔNG email/push */}
        {reminders && (
          <div className="rounded-lg bg-slate-900 p-4" data-testid="valuation-reminders">
            <h2 className="mb-1 text-lg font-semibold">Nhắc định giá lại</h2>
            <p className="mb-3 text-xs text-slate-500">
              Tài sản định giá tay (BĐS/đồ quý...) — chu kỳ gợi ý {reminders.cycleDays} ngày
              kể từ lần định giá gần nhất.
            </p>
            {reminders.reminders.length === 0 ? (
              <p className="text-sm text-slate-500">
                Không có tài sản định giá tay nào — thêm ở trang Assets.
              </p>
            ) : (
              <ul className="space-y-1 text-sm">
                {reminders.reminders.map((r) => (
                  <li
                    key={r.itemId}
                    className={`flex items-center justify-between rounded px-3 py-2 ${
                      r.overdue ? "bg-amber-900/40" : "bg-slate-800"
                    }`}
                    data-testid={`reminder-${r.itemId}`}
                  >
                    <span>
                      {r.name}
                      {r.overdue && (
                        <span className="ml-2 text-xs font-bold text-amber-300">
                          quá {r.daysSince} ngày chưa định giá
                        </span>
                      )}
                      {!r.overdue && r.daysSince !== null && (
                        <span className="ml-2 text-xs text-slate-400">
                          {r.daysSince} ngày trước
                        </span>
                      )}
                    </span>
                    <button
                      type="button"
                      className="rounded bg-slate-700 px-2 py-1 text-xs hover:bg-slate-600"
                      onClick={() => {
                        setRevalModalFor(r.itemId);
                        setRevalPrice("");
                        setRevalError(null);
                      }}
                    >
                      Định giá lại
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-xs text-slate-500" data-testid="reminders-disclaimer">
              ⚠️ {reminders.disclaimer} — nhắc in-app, KHÔNG gửi email/push.
            </p>
          </div>
        )}

        {/* Modal định giá lại — B3-N38 */}
        {revalModalFor !== null && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
            data-testid="reval-modal"
          >
            <div className="w-96 rounded-lg bg-slate-800 p-6">
              <h3 className="mb-2 text-lg font-semibold">Định giá lại tài sản</h3>
              <p className="mb-3 text-xs text-slate-400">
                Nhập TỔNG giá trị hiện tại — ghi giao dịch type revaluation (qty=1) hôm nay.
              </p>
              <input
                type="text"
                className="mb-2 w-full rounded bg-slate-900 px-3 py-2 text-sm"
                placeholder="VD: 2500000000"
                value={revalPrice}
                onChange={(e) => setRevalPrice(e.target.value)}
                data-testid="reval-price-input"
              />
              {revalError && (
                <p className="mb-2 text-xs text-rose-400" data-testid="reval-error">
                  {revalError}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  className="rounded bg-slate-700 px-3 py-1 text-sm hover:bg-slate-600"
                  onClick={() => setRevalModalFor(null)}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  className="rounded bg-emerald-700 px-3 py-1 text-sm hover:bg-emerald-600 disabled:opacity-50"
                  disabled={revalBusy}
                  onClick={() => void submitRevaluation(revalModalFor)}
                  data-testid="reval-submit"
                >
                  {revalBusy ? "Đang ghi..." : "Ghi định giá"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Bảng phân bổ asset class */}
        <div className="rounded-lg bg-slate-900 p-4">
          <h2 className="mb-3 text-lg font-semibold">Phân bổ theo loại tài sản</h2>
          {allocation.length === 0 ? (
            <p className="text-sm text-slate-500">Chưa có tài sản. Thêm tài sản ở trang Assets.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-left text-slate-400">
                <tr>
                  <th className="pb-2">Loại</th>
                  <th className="pb-2 text-right">Giá trị</th>
                  <th className="pb-2 text-right">%</th>
                  <th className="pb-2">Phân bổ</th>
                </tr>
              </thead>
              <tbody>
                {allocation.map((row) => (
                  <tr key={row.class.id} className="border-t border-slate-800">
                    <td className="py-2">{row.class.name}</td>
                    <td className="py-2 text-right">{FORMAT_VND.format(row.value)}</td>
                    <td className="py-2 text-right">{row.pct.toFixed(1)}%</td>
                    <td className="py-2 w-1/3">
                      <div className="h-2 overflow-hidden rounded bg-slate-800">
                        <div
                          className="h-2 rounded bg-emerald-500"
                          style={{ width: `${row.pct}%` }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Danh sách tài sản gọn */}
        <div className="rounded-lg bg-slate-900 p-4">
          <h2 className="mb-3 text-lg font-semibold">Tài sản</h2>
          {valuations.length === 0 ? (
            <p className="text-sm text-slate-500">Chưa có tài sản nào.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {valuations.map(({ item, value, lastTx, autoValued }) => {
                const cls = classes.find((c) => c.id === item.classId);
                return (
                  <li
                    key={item.id}
                    className="flex items-center justify-between rounded bg-slate-800 px-3 py-2"
                  >
                    <div>
                      <span className="font-medium">{item.name}</span>
                      <span className="ml-2 text-xs text-slate-400">
                        {cls?.code ?? item.assetClassCode ?? "?"} · {item.currency}
                      </span>
                    </div>
                    <div className="text-right">
                      <div>{FORMAT_VND.format(value)}</div>
                      {lastTx && (
                        <div className="text-xs text-slate-500">
                          gần nhất: {lastTx.type}{" "}
                          {lastTx.price ? `@ ${Number(lastTx.price).toLocaleString("vi-VN")}` : ""}
                        </div>
                      )}
                      {!autoValued && (
                        <div className="text-xs text-amber-500">chưa định giá tự động</div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}
