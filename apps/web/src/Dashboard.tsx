import { useEffect, useMemo, useState } from "react";
import {
  api,
  fetchGriCurrent,
  type AssetClass,
  type AssetGroup,
  type AssetItemWithPrice,
  type GriCurrent,
  type Transaction,
} from "./api";

const DEFAULT_USER_ID = "65804a08-9165-4d0a-a64a-920e1570493a";

// Ngưỡng cảnh báo GRI R16: <26 xanh (thấp), 26–51 vàng (trung bình), >51 đỏ (cao).
export function griTextClass(v: number): string {
  if (v < 26) return "text-emerald-300";
  if (v <= 51) return "text-amber-300";
  return "text-rose-300";
}

export function griBadgeClass(v: number): string {
  if (v < 26) return "bg-emerald-900/60 text-emerald-300";
  if (v <= 51) return "bg-amber-900/60 text-amber-300";
  return "bg-rose-900/60 text-rose-300";
}

export function griLevelLabel(v: number): string {
  if (v < 26) return "rủi ro thấp";
  if (v <= 51) return "rủi ro trung bình";
  return "rủi ro cao";
}

const FORMAT_VND = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

// Tính giá trị ước tính của 1 item từ transactions:
// buy/deposit → cộng qty*price; sell/withdraw → trừ; revaluation → ghi đè giá trị (qty*price).
// Nếu không có snapshot, hiển thị nhãn "chưa định giá tự động".
function itemValueFromTx(txs: Transaction[]): number {
  let value = 0;
  for (const t of txs) {
    const qty = Number(t.qty ?? "0");
    const price = Number(t.price ?? "0");
    if (t.type === "revaluation") {
      value = qty * price; // ghi đè
    } else if (t.type === "buy" || t.type === "deposit" || t.type === "interest" || t.type === "dividend" || t.type === "rental_income") {
      value += qty * price - Number(t.fee ?? "0");
    } else if (t.type === "sell" || t.type === "withdraw" || t.type === "fee") {
      value -= qty * price + Number(t.fee ?? "0");
    }
  }
  return value;
}

// Tổng số lượng đang giữ từ transactions (buy/deposit/... +, sell/withdraw/fee -).
// Dùng để nhân với latestPrice khi có price snapshot (B2-N08).
function qtyHeldFromTx(txs: Transaction[]): number {
  let qty = 0;
  for (const t of txs) {
    const n = Number(t.qty ?? "0");
    if (t.type === "buy" || t.type === "deposit" || t.type === "interest" || t.type === "dividend" || t.type === "rental_income") {
      qty += n;
    } else if (t.type === "sell" || t.type === "withdraw" || t.type === "fee") {
      qty -= n;
    }
    // revaluation không đổi qty.
  }
  return qty;
}

type ItemValuation = {
  item: AssetItemWithPrice;
  value: number;
  lastTx?: Transaction;
  autoValued: boolean;
};

export default function Dashboard({ userId = DEFAULT_USER_ID }: { userId?: string }) {
  const [classes, setClasses] = useState<AssetClass[]>([]);
  const [groups, setGroups] = useState<AssetGroup[]>([]);
  const [items, setItems] = useState<AssetItemWithPrice[]>([]);
  const [txsByItem, setTxsByItem] = useState<Record<number, Transaction[]>>({});
  const [gri, setGri] = useState<GriCurrent>({ value: null, ts: null });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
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
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    // GRI hiện tại (B2-N14): fetch song song, lỗi/null không làm crash trang —
    // fetchGriCurrent tự normalize về {value: null}.
    void fetchGriCurrent().then((g) => {
      if (!cancelled) setGri(g);
    });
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
  // Cross-currency check: nếu có item non-VND → tổng chưa quy đổi, báo sếp
  const hasNonVND = valuations.some((v) => v.item.currency && v.item.currency !== "VND");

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

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-8 text-slate-100">
      <header className="mx-auto mb-6 max-w-4xl">
        <h1 className="text-3xl font-bold tracking-tight">Tổng quan tài sản</h1>
        <p className="mt-1 text-xs text-slate-500">
          Người dùng: <span className="font-mono">{userId}</span> · {groups.length} nhóm ·{" "}
          {items.length} tài sản
        </p>
        {error && (
          <p className="mt-2 rounded bg-rose-900/40 px-3 py-1 text-rose-300">Lỗi: {error}</p>
        )}
      </header>

      <section className="mx-auto max-w-4xl space-y-6">
        {/* GRI hiện tại (B2-N14 — dải màu ngưỡng R16) */}
        <div className="rounded-lg bg-slate-900 p-6" data-testid="gri-card">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-400">Chỉ số rủi ro toàn cầu (GRI)</p>
            {gri.value !== null && (
              <span className={`rounded px-2 py-0.5 text-xs font-medium ${griBadgeClass(gri.value)}`}>
                {griLevelLabel(gri.value)}
              </span>
            )}
          </div>
          {gri.value === null ? (
            <p className="mt-2 text-lg text-slate-500">Chưa có dữ liệu GRI — engine chưa chạy lần nào</p>
          ) : (
            <>
              <p className={`mt-1 text-4xl font-bold ${griTextClass(gri.value)}`}>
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

        {/* Tổng giá trị */}
        <div className="rounded-lg bg-gradient-to-br from-emerald-900/40 to-slate-900 p-6">
          <p className="text-sm text-slate-400">Tổng giá trị tài sản</p>
          <p className="mt-1 text-4xl font-bold text-emerald-300">{FORMAT_VND.format(totalValue)}</p>
          <p className="mt-2 text-xs text-slate-500">
            * Giá trị tính từ giao dịch (buy/sell/revaluation);{" "}
            {anyAutoValued
              ? "một số tài sản đã định giá tự động qua price snapshot."
              : "chưa có tài sản nào định giá tự động qua price snapshot."}
            {hasNonVND && " · ⚠️ Có tài sản ngoại tệ (USD/SJC/Khác) chưa quy đổi sang VND — tổng trên là cộng ngang đa tiền tệ."}
          </p>
        </div>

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
