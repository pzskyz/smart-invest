import { useState } from "react";
import { api, type Transaction } from "../api";
import { TRANSACTION_TYPES } from "./format";
import { NumberInput } from "./NumberInput";

export function TxEditForm({ tx, onDone, onCancel }: { tx: Transaction; onDone: () => void; onCancel: () => void }) {
  const [type, setType] = useState(tx.type);
  const [price, setPrice] = useState(tx.price ?? "");
  const [qty, setQty] = useState(tx.qty ?? "");
  const [date, setDate] = useState(tx.date.slice(0, 10));
  const [note, setNote] = useState(tx.note ?? "");
  const [saving, setSaving] = useState(false);
  return (
    <form
      className="flex flex-wrap items-center gap-2 rounded bg-slate-800/60 p-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
          await api.updateTransaction(tx.id, {
            type,
            price: price || undefined,
            qty: qty || undefined,
            date: date ? new Date(date).toISOString() : undefined,
            note: note || null,
          });
          onDone();
        } catch (err) {
          alert(err instanceof Error ? err.message : String(err));
        } finally {
          setSaving(false);
        }
      }}
    >
      <select
        className="rounded bg-slate-800 px-2 py-1"
        value={type}
        onChange={(e) => setType(e.target.value)}
        aria-label="transaction type"
      >
        {Object.entries(TRANSACTION_TYPES).map(([val, label]) => (
          <option key={val} value={val}>
            {label}
          </option>
        ))}
      </select>
      <input
        type="date"
        className="rounded bg-slate-800 px-2 py-1"
        value={date}
        onChange={(e) => setDate(e.target.value)}
        aria-label="transaction date"
      />
      <NumberInput
        value={qty}
        onChange={setQty}
        placeholder="Số lượng"
        className="w-28 rounded bg-slate-800 px-2 py-1"
        ariaLabel="quantity"
      />
      <span className="text-slate-500">×</span>
      <NumberInput
        value={price}
        onChange={setPrice}
        placeholder="Đơn giá"
        className="w-32 rounded bg-slate-800 px-2 py-1"
        ariaLabel="price"
      />
      <input
        className="flex-1 rounded bg-slate-800 px-2 py-1"
        placeholder="Ghi chú"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <button disabled={saving} className="rounded bg-emerald-600 px-3 py-1 text-sm disabled:opacity-50">
        {saving ? "Đang lưu…" : "Lưu"}
      </button>
      <button type="button" onClick={onCancel} className="rounded bg-slate-700 px-3 py-1 text-sm hover:bg-slate-600">
        Hủy
      </button>
    </form>
  );
}
