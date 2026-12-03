import { useCallback, useEffect, useState } from "react";
import { api, type AssetClass, type AssetGroup, type AssetItemWithPrice, type Transaction } from "./api";
import { FORMAT_NUM, FORMAT_VND, TRANSACTION_TYPES, formatCompact, formatPrice, formatQty } from "./asset-page/format";
import { calcItemSummary } from "./asset-page/itemSummary";
import { ItemForm } from "./asset-page/ItemForm";
import { EditForm } from "./asset-page/EditForm";
import { TransactionForm } from "./asset-page/TransactionForm";
import { TxEditForm } from "./asset-page/TxEditForm";

type ItemWithTransactions = {
  item: AssetItemWithPrice;
  txs: Transaction[];
  showTxForm: boolean;
  editing: boolean;
  editingTxId: number | null;
};

// si-P0-idor: dữ liệu luôn là của user đăng nhập (server cũng ép theo token) — bỏ ô nhập UUID tay
export default function App({ userId }: { userId: string }) {
  const [classes, setClasses] = useState<AssetClass[]>([]);
  const [groups, setGroups] = useState<AssetGroup[]>([]);
  const [items, setItems] = useState<Record<number, ItemWithTransactions[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [newGroupName, setNewGroupName] = useState("");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const loadClasses = useCallback(async () => {
    setClasses(await api.listAssetClasses());
  }, []);

  const loadGroups = useCallback(async () => {
    setGroups(await api.listAssetGroups(userId));
  }, [userId]);

  const loadItems = useCallback(async (groupId: number) => {
    const list = await api.listAssetItems(groupId);
    const withTx = await Promise.all(
      list.map(async (item) => ({
        item,
        txs: await api.listTransactions(item.id),
        showTxForm: false,
        editing: false,
        editingTxId: null,
      })),
    );
    setItems((prev) => ({ ...prev, [groupId]: withTx }));
  }, []);

  useEffect(() => {
    loadClasses().catch((e: unknown) => setError(String(e)));
  }, [loadClasses]);

  useEffect(() => {
    loadGroups().catch((e: unknown) => setError(String(e)));
  }, [loadGroups]);

  useEffect(() => {
    groups.forEach((g) => {
      loadItems(g.id).catch((e: unknown) => setError(String(e)));
    });
  }, [groups, loadItems]);

  const className = (classId: number) =>
    classes.find((c) => c.id === classId)?.name ?? "?";

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-8 text-slate-100">
      {toast && (
        <div className="fixed right-4 top-4 z-50 rounded-lg bg-emerald-600 px-4 py-2 text-sm shadow-lg">
          {toast}
        </div>
      )}
      <header className="mx-auto mb-6 max-w-4xl">
        <h1 className="text-3xl font-bold tracking-tight">Quản lý tài sản — Module A</h1>
        <p className="mt-1 text-sm text-slate-400">
          Dữ liệu tài sản của tài khoản đang đăng nhập.
        </p>
        {error && (
          <p className="mt-2 rounded bg-rose-900/40 px-3 py-1 text-rose-300">Lỗi: {error}</p>
        )}
      </header>

      <section className="mx-auto max-w-4xl space-y-6">
        <div className="rounded-lg bg-slate-900 p-4">
          <h2 className="mb-3 text-lg font-semibold">Thêm nhóm tài sản</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newGroupName.trim()) return;
              try {
                await api.createAssetGroup(userId, newGroupName.trim());
                setNewGroupName("");
                await loadGroups();
                showToast("Đã thêm nhóm");
              } catch (err) {
                setError(err instanceof Error ? err.message : String(err));
              }
            }}
          >
            <input
              className="w-64 rounded bg-slate-800 px-3 py-2"
              placeholder="Tên nhóm (vd: Danh mục CK)"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              aria-label="tên nhóm"
            />
            <button className="ml-2 rounded bg-emerald-600 px-4 py-2 font-medium hover:bg-emerald-500">
              Thêm nhóm
            </button>
          </form>
        </div>

        {groups.map((group) => (
          <div key={group.id} className="rounded-lg bg-slate-900 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-semibold">
                {group.name}
              </h3>
              <button
                className="rounded bg-rose-800 px-2 py-1 text-xs hover:bg-rose-700"
                onClick={async () => {
                  try {
                    await api.deleteAssetGroup(group.id);
                    await loadGroups();
                    showToast("Đã xóa nhóm");
                  } catch (err) {
                    setError(err instanceof Error ? err.message : String(err));
                  }
                }}
              >
                Xóa nhóm
              </button>
            </div>

            <ItemForm groupId={group.id} classes={classes} onCreated={() => { loadItems(group.id); showToast("Đã thêm tài sản"); }} />

            <ul className="mt-4 space-y-3">
              {(items[group.id] ?? []).map(({ item, txs, showTxForm, editing, editingTxId }) => {
                const summary = calcItemSummary(txs, item.latestPrice, item);
                return (
                <li key={item.id} className="rounded-lg bg-slate-800 p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <span className="text-lg font-medium">{item.name}</span>
                      {item.meta?.symbol != null && (
                        <span className="ml-1.5 rounded bg-slate-700 px-1.5 py-0.5 text-xs font-mono text-sky-300">
                          {String(item.meta.symbol)}
                        </span>
                      )}
                      {item.unit && (
                        <span className="ml-1 text-sm text-slate-400">({item.unit})</span>
                      )}
                      <div className="mt-0.5 text-xs text-slate-400">
                        {className(item.classId)} · {item.currency}
                      </div>
                    </div>
                    <div className="flex gap-2 text-sm">
                      <button
                        className="rounded bg-slate-700 px-3 py-1 hover:bg-slate-600"
                        data-testid={`edit-${item.id}`}
                        onClick={() => {
                          const next = (items[group.id] ?? []).map((it) =>
                            it.item.id === item.id ? { ...it, editing: !it.editing, showTxForm: false } : it,
                          );
                          setItems((p) => ({ ...p, [group.id]: next }));
                        }}
                      >
                        {editing ? "Hủy" : "Sửa"}
                      </button>
                      <button
                        className="rounded bg-rose-700 px-3 py-1 hover:bg-rose-600"
                        data-testid={`del-${item.id}`}
                        onClick={async () => {
                          try {
                            await api.deleteAssetItem(item.id);
                            await loadItems(group.id);
                            showToast("Đã xóa tài sản");
                          } catch (err) {
                            setError(err instanceof Error ? err.message : String(err));
                          }
                        }}
                      >
                        Xóa
                      </button>
                      <button
                        className="rounded bg-indigo-700 px-3 py-1 hover:bg-indigo-600"
                        data-testid={`tx-${item.id}`}
                        onClick={() => {
                          const next = (items[group.id] ?? []).map((it) =>
                            it.item.id === item.id ? { ...it, showTxForm: !it.showTxForm, editing: false } : it,
                          );
                          setItems((p) => ({ ...p, [group.id]: next }));
                        }}
                      >
                        {showTxForm ? "Đóng" : "+ Giao dịch"}
                      </button>
                    </div>
                  </div>

                  {(summary.qtyHeld > 0 || item.valuationMode === "cashflow") && (
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                      {item.valuationMode !== "cashflow" && (
                        <>
                          <span>Đang giữ: <span className="font-medium text-slate-200">{formatQty(String(summary.qtyHeld))}{item.unit ? ` ${item.unit}` : ""}</span></span>
                          <span>Giá vốn TB: <span className="font-medium text-slate-200">{summary.avgCost > 0 ? FORMAT_NUM.format(summary.avgCost) : "—"}</span></span>
                          <span>Tổng vốn: <span className="font-medium text-slate-200">{summary.totalCost > 0 ? formatCompact(summary.totalCost, item.currency, item.unit) : "—"}</span></span>
                          {summary.currentPrice !== null && (
                            <>
                              <span>Giá hiện tại: <span className="font-medium text-slate-200">{FORMAT_NUM.format(summary.currentPrice)}</span></span>
                              <span>Giá trị: <span className="font-medium text-slate-200">{summary.currentValue !== null ? formatCompact(summary.currentValue, item.currency, item.unit) : "—"}</span></span>
                              {summary.totalPnl !== null && (
                                <span className={summary.totalPnl >= 0 ? "font-medium text-emerald-400" : "font-medium text-rose-400"}>
                                  {summary.totalPnl >= 0 ? "▲" : "▼"} {formatCompact(Math.abs(summary.totalPnl), item.currency, item.unit)}
                                  {summary.pnlPct !== null && ` (${summary.pnlPct >= 0 ? "+" : ""}${FORMAT_NUM.format(summary.pnlPct)}%)`}
                                </span>
                              )}
                            </>
                          )}
                          {summary.currentPrice === null && item.valuationMode === "auto" && (
                            <span className="italic text-amber-500/70">
                              {item.meta?.symbol
                                ? `chưa có giá snapshot cho mã ${item.meta.symbol as string}`
                                : "chưa có mã CK — bấm Sửa để thêm"}
                            </span>
                          )}
                        </>
                      )}
                      {item.valuationMode === "cashflow" && (
                        <>
                          <span>Vốn gốc: <span className="font-medium text-slate-200">{summary.totalCost > 0 ? formatCompact(summary.totalCost, item.currency, item.unit) : "—"}</span></span>
                          <span>Dòng tiền đã thu: <span className="font-medium text-emerald-400">{summary.totalCashflowReceived > 0 ? formatCompact(summary.totalCashflowReceived, item.currency, item.unit) : "—"}</span></span>
                          <span>Số tháng vận hành: <span className="font-medium text-slate-200">{summary.monthsHeld > 0 ? summary.monthsHeld : "—"}</span></span>
                          <span title="Tỷ suất sinh lời năm đơn giản = (dòng tiền / vốn) × (12 / tháng)">ROI năm: <span className="font-medium text-slate-200">{summary.simpleROIAnnual !== null ? `${FORMAT_NUM.format(summary.simpleROIAnnual)}%` : "—"}</span></span>
                          <span title="Tỷ suất sinh lời nội bộ (XIRR) trên dòng vốn + dòng tiền có ngày">IRR: <span className="font-medium text-sky-300">{summary.irrEstimate !== null ? `${FORMAT_NUM.format(summary.irrEstimate)}%` : "—"}</span></span>
                        </>
                      )}
                    </div>
                  )}

                  {editing && <EditForm item={item} onDone={() => { loadItems(group.id); showToast("Đã cập nhật"); }} />}
                  {showTxForm && (
                    <TransactionForm item={item} onCreated={() => { loadItems(group.id); showToast("Đã thêm giao dịch"); }} />
                  )}

                  {txs.length > 0 && (
                    <div className="mt-3 border-t border-slate-700 pt-2">
                      <div className="mb-1 text-xs font-medium text-slate-400">Lịch sử giao dịch</div>
                      <ul className="space-y-1 text-sm text-slate-300">
                        {txs.map((t) => {
                          const val = Number(t.price ?? 0) * Number(t.qty ?? 0);
                          const isEditingTx = editingTxId === t.id;
                          return (
                            <li key={t.id}>
                              {isEditingTx ? (
                                <TxEditForm
                                  tx={t}
                                  onDone={() => { loadItems(group.id); showToast("Đã sửa giao dịch"); }}
                                  onCancel={() => {
                                    const next = (items[group.id] ?? []).map((it) =>
                                      it.item.id === item.id ? { ...it, editingTxId: null } : it,
                                    );
                                    setItems((p) => ({ ...p, [group.id]: next }));
                                  }}
                                />
                              ) : (
                                <div className="flex items-center gap-3">
                                  <span className="font-mono text-xs text-slate-500">
                                    {new Date(t.date).toLocaleDateString("vi-VN")}
                                  </span>
                                  <span className="min-w-[80px] font-medium" style={{ color: ["buy", "deposit", "interest", "dividend", "rental_income", "escrow"].includes(t.type) ? "#34d399" : "#f87171" }}>
                                    {TRANSACTION_TYPES[t.type] ?? t.type}
                                  </span>
                                  {t.qty && <span className="text-slate-400">{formatQty(t.qty)}</span>}
                                  {t.price && <span>@ {formatPrice(t.price)}</span>}
                                  {val > 0 && <span className="font-medium">{FORMAT_VND.format(val)}</span>}
                                  {val > 0 && <span className="text-xs text-slate-500">({formatCompact(val, item.currency, item.unit)})</span>}
                                  {t.note && <span className="italic text-slate-500">“{t.note}”</span>}
                                  <button
                                    className="ml-auto rounded bg-slate-700 px-2 py-0.5 text-xs hover:bg-slate-600"
                                    onClick={() => {
                                      const next = (items[group.id] ?? []).map((it) =>
                                        it.item.id === item.id ? { ...it, editingTxId: t.id } : it,
                                      );
                                      setItems((p) => ({ ...p, [group.id]: next }));
                                    }}
                                  >
                                    Sửa
                                  </button>
                                  <button
                                    className="rounded bg-rose-800 px-2 py-0.5 text-xs hover:bg-rose-700"
                                    onClick={async () => {
                                      try {
                                        await api.deleteTransaction(t.id);
                                        await loadItems(group.id);
                                        showToast("Đã xóa giao dịch");
                                      } catch (err) {
                                        setError(err instanceof Error ? err.message : String(err));
                                      }
                                    }}
                                  >
                                    Xóa
                                  </button>
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </li>
                );
              })}
              {(items[group.id]?.length ?? 0) === 0 && (
                <li className="rounded-lg border border-dashed border-slate-700 p-6 text-center text-sm text-slate-500">
                  Chưa có tài sản trong nhóm này. Thêm ở trên.
                </li>
              )}
            </ul>
          </div>
        ))}
      </section>
    </main>
  );
}
