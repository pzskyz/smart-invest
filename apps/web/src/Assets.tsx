import { useCallback, useEffect, useState } from "react";
import {
  api,
  type AssetClass,
  type AssetGroup,
  type AssetItem,
  type Transaction,
} from "./api";

const DEFAULT_USER_ID = "65804a08-9165-4d0a-a64a-920e1570493a";

const TRANSACTION_TYPES = [
  "buy",
  "sell",
  "deposit",
  "withdraw",
  "interest",
  "dividend",
  "rental_income",
  "revaluation",
  "fee",
  "other",
] as const;

type ItemWithTransactions = {
  item: AssetItem;
  txs: Transaction[];
  showTxForm: boolean;
  editing: boolean;
};

export default function App() {
  const [userId, setUserId] = useState(DEFAULT_USER_ID);
  const [classes, setClasses] = useState<AssetClass[]>([]);
  const [groups, setGroups] = useState<AssetGroup[]>([]);
  const [items, setItems] = useState<Record<number, ItemWithTransactions[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [newGroupName, setNewGroupName] = useState("");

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

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-8 text-slate-100">
      <header className="mx-auto mb-6 max-w-4xl">
        <h1 className="text-3xl font-bold tracking-tight">Quản lý tài sản — Module A</h1>
        <p className="mt-1 text-sm text-slate-400">
          Dữ liệu người dùng (UUID tạm, chưa có auth):{" "}
          <input
            className="rounded bg-slate-800 px-2 py-0.5 font-mono text-xs"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
          />
        </p>
        {error && (
          <p className="mt-2 rounded bg-rose-900/40 px-3 py-1 text-rose-300">Lỗi: {error}</p>
        )}
      </header>

      <section className="mx-auto max-w-4xl space-y-6">
        {/* Form thêm nhóm tài sản */}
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

        {/* Danh sách nhóm + items */}
        {groups.map((group) => (
          <div key={group.id} className="rounded-lg bg-slate-900 p-4">
            <h3 className="mb-3 flex items-center justify-between text-lg font-semibold">
              <span>{group.name}</span>
              <button
                className="text-sm text-slate-400 hover:text-slate-200"
                onClick={() => loadItems(group.id)}
              >
                ↻ tải items
              </button>
            </h3>

            <ItemForm groupId={group.id} classes={classes} onCreated={() => loadItems(group.id)} />

            <ul className="mt-4 space-y-3">
              {(items[group.id] ?? []).map(({ item, txs, showTxForm, editing }) => (
                <li key={item.id} className="rounded bg-slate-800 p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-medium">{item.name}</span>
                      <span className="ml-2 text-xs text-slate-400">
                        {classes.find((c) => c.id === item.classId)?.code ?? "?"} · {item.currency} ·{" "}
                        {item.valuationMode}
                      </span>
                    </div>
                    <div className="flex gap-2 text-sm">
                      <button
                        className="rounded bg-slate-700 px-2 py-1 hover:bg-slate-600"
                        data-testid={`edit-${item.id}`}
                        onClick={() => {
                          const next = (items[group.id] ?? []).map((it) =>
                            it.item.id === item.id ? { ...it, editing: !it.editing } : it,
                          );
                          setItems((p) => ({ ...p, [group.id]: next }));
                        }}
                      >
                        {editing ? "Hủy" : "Sửa"}
                      </button>
                      <button
                        className="rounded bg-rose-700 px-2 py-1 hover:bg-rose-600"
                        data-testid={`del-${item.id}`}
                        onClick={async () => {
                          if (!confirm(`Xóa "${item.name}"?`)) return;
                          await api.deleteAssetItem(item.id);
                          await loadItems(group.id);
                        }}
                      >
                        Xóa
                      </button>
                      <button
                        className="rounded bg-indigo-700 px-2 py-1 hover:bg-indigo-600"
                        data-testid={`tx-${item.id}`}
                        onClick={() => {
                          const next = (items[group.id] ?? []).map((it) =>
                            it.item.id === item.id ? { ...it, showTxForm: !it.showTxForm } : it,
                          );
                          setItems((p) => ({ ...p, [group.id]: next }));
                        }}
                      >
                        {showTxForm ? "Đóng GD" : "Giao dịch"}
                      </button>
                    </div>
                  </div>

                  {editing && <EditForm item={item} onDone={() => loadItems(group.id)} />}
                  {showTxForm && (
                    <TransactionForm itemId={item.id} onCreated={() => loadItems(group.id)} />
                  )}

                  {txs.length > 0 && (
                    <ul className="mt-3 space-y-1 text-sm text-slate-300">
                      {txs.map((t) => (
                        <li key={t.id} className="flex gap-3">
                          <span className="font-mono text-xs text-slate-400">
                            {new Date(t.date).toLocaleDateString("vi-VN")}
                          </span>
                          <span>{t.type}</span>
                          {t.price && <span>price {t.price}</span>}
                          {t.note && <span className="italic">“{t.note}”</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
              {(items[group.id]?.length ?? 0) === 0 && (
                <li className="text-sm text-slate-500">Chưa có tài sản. Thêm ở trên.</li>
              )}
            </ul>
          </div>
        ))}
      </section>
    </main>
  );
}

function ItemForm({
  groupId,
  classes,
  onCreated,
}: {
  groupId: number;
  classes: AssetClass[];
  onCreated: () => void;
}) {
  const [name, setName] = useState("");
  const [classCode, setClassCode] = useState("");
  return (
    <form
      className="mt-2 flex flex-wrap gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!name || !classCode) return;
        await api.createAssetItem({ groupId, assetClassCode: classCode, name });
        setName("");
        setClassCode("");
        onCreated();
      }}
    >
      <select
        className="rounded bg-slate-800 px-2 py-1.5"
        value={classCode}
        onChange={(e) => setClassCode(e.target.value)}
        aria-label="asset class"
      >
        <option value="">Loại tài sản…</option>
        {classes.map((c) => (
          <option key={c.id} value={c.code}>
            {c.name}
          </option>
        ))}
      </select>
      <input
        className="flex-1 rounded bg-slate-800 px-3 py-1.5"
        placeholder="Tên tài sản (vd: Sổ tiết kiệm VCB)"
        value={name}
        onChange={(e) => setName(e.target.value)}
        aria-label="tên tài sản"
      />
      <button className="rounded bg-emerald-600 px-3 py-1.5 hover:bg-emerald-500">+ Tài sản</button>
    </form>
  );
}

function EditForm({ item, onDone }: { item: AssetItem; onDone: () => void }) {
  const [name, setName] = useState(item.name);
  const [mode, setMode] = useState(item.valuationMode);
  return (
    <form
      className="mt-2 flex gap-2 text-sm"
      onSubmit={async (e) => {
        e.preventDefault();
        await api.updateAssetItem(item.id, { name, valuationMode: mode });
        onDone();
      }}
    >
      <input className="rounded bg-slate-700 px-2 py-1" value={name} onChange={(e) => setName(e.target.value)} />
      <select
        className="rounded bg-slate-700 px-2 py-1"
        value={mode}
        onChange={(e) => setMode(e.target.value as "auto" | "manual")}
      >
        <option value="manual">manual</option>
        <option value="auto">auto</option>
      </select>
      <button className="rounded bg-emerald-600 px-3 py-1">Lưu</button>
    </form>
  );
}

function TransactionForm({ itemId, onCreated }: { itemId: number; onCreated: () => void }) {
  const [type, setType] = useState<(typeof TRANSACTION_TYPES)[number]>("buy");
  const [price, setPrice] = useState("");
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  return (
    <form
      className="mt-2 flex flex-wrap gap-2 text-sm"
      onSubmit={async (e) => {
        e.preventDefault();
        await api.createTransaction(itemId, {
          type,
          price: price || undefined,
          qty: qty || undefined,
          note: note || undefined,
        });
        setPrice("");
        setQty("");
        setNote("");
        onCreated();
      }}
    >
      <select
        className="rounded bg-slate-700 px-2 py-1"
        value={type}
        onChange={(e) => setType(e.target.value as (typeof TRANSACTION_TYPES)[number])}
        aria-label="transaction type"
      >
        {TRANSACTION_TYPES.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>
      <input
        className="w-20 rounded bg-slate-700 px-2 py-1"
        placeholder="qty"
        value={qty}
        onChange={(e) => setQty(e.target.value)}
      />
      <input
        className="w-24 rounded bg-slate-700 px-2 py-1"
        placeholder="price"
        value={price}
        onChange={(e) => setPrice(e.target.value)}
      />
      <input
        className="flex-1 rounded bg-slate-700 px-2 py-1"
        placeholder="ghi chú"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <button className="rounded bg-indigo-600 px-3 py-1">+ Giao dịch</button>
    </form>
  );
}
