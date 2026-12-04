import { useEffect, useMemo, useState } from "react";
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
} from "../api";
import { emergencyFundMonths, itemValueFromTx, qtyHeldFromTx, type ItemValuation } from "./calc";
import type {
  PortfolioSummary,
  SavingsCompareData,
  ValuationRemindersData,
  WeeklyDigestData,
} from "./types";

export interface AllocationRow {
  class: AssetClass;
  value: number;
  pct: number;
}

/**
 * useDashboardData — gom TOÀN BỘ phần fetch + tính toán của trang Tổng quan
 * (tách từ Dashboard.tsx ở si-ui-2 để file trang gọn và dễ đọc).
 *
 * KHÔNG đổi hành vi: cùng endpoint, cùng thứ tự, cùng guard shape,
 * cùng cơ chế "fail im lặng → trang vẫn sống".
 */
export function useDashboardData(userId: string) {
  const [classes, setClasses] = useState<AssetClass[]>([]);
  const [groups, setGroups] = useState<AssetGroup[]>([]);
  const [items, setItems] = useState<AssetItemWithPrice[]>([]);
  const [txsByItem, setTxsByItem] = useState<Record<number, Transaction[]>>({});
  const [gri, setGri] = useState<GriCurrent>({ value: null, ts: null });
  const [summary, setSummary] = useState<PortfolioSummary | null>(null);
  // B3-N37: so lãi suất sổ tiết kiệm — chỉ thông tin, KHÔNG khuyến nghị chuyển
  const [savings, setSavings] = useState<SavingsCompareData | null>(null);
  // B3-N38: nhắc định giá lại tài sản manual — in-app only (KHÔNG email/push)
  const [reminders, setReminders] = useState<ValuationRemindersData | null>(null);
  // B3-N41: weekly digest in-app — POST các mảnh đã fetch lên route mỏng
  // (engine backtest ở API, KHÔNG kéo vào bundle web) → render collapsible
  const [digest, setDigest] = useState<WeeklyDigestData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // GRI fetch song song NGAY từ đầu (promise chia sẻ — weekly-digest await
    // để lấy value; B2-N14 lỗi/null không crash)
    const griPromise = fetchGriCurrent().then((g) => {
      if (!cancelled) setGri(g);
      return g;
    });
    void griPromise.catch(() => undefined);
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
          savings?: SavingsCompareData;
          reminders?: ValuationRemindersData;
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
        await http<SavingsCompareData>(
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
        await http<ValuationRemindersData>(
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
        await http<WeeklyDigestData>(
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
  const allocation: AllocationRow[] = useMemo(() => {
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

  return {
    classes,
    groups,
    items,
    txsByItem,
    gri,
    summary,
    savings,
    reminders,
    digest,
    error,
    valuations,
    totalValue,
    anyAutoValued,
    allocation,
    emergencyFund,
    setSummary,
    setReminders,
  };
}
