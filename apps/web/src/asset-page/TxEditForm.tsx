import { useState } from "react";
import { api, type Transaction } from "../api";
import { TRANSACTION_TYPES } from "./format";
import { NumberInput } from "./NumberInput";
import ValuePreview from "./ValuePreview";
import { Button, Input, Select } from "../ui";

export function TxEditForm({ tx, currency, onDone, onCancel }: { tx: Transaction; currency: string; onDone: () => void; onCancel: () => void }) {
  const [type, setType] = useState(tx.type);
  const [price, setPrice] = useState(tx.price ?? "");
  const [qty, setQty] = useState(tx.qty ?? "");
  const [date, setDate] = useState(tx.date.slice(0, 10));
  const [note, setNote] = useState(tx.note ?? "");
  const [saving, setSaving] = useState(false);
  return (
    <form
      className="flex flex-wrap items-center gap-2 rounded-control bg-panel/60 p-2"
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
      <Select
        className="w-auto"
        value={type}
        onChange={(e) => setType(e.target.value)}
        aria-label="transaction type"
      >
        {Object.entries(TRANSACTION_TYPES).map(([val, label]) => (
          <option key={val} value={val}>
            {label}
          </option>
        ))}
      </Select>
      <Input
        type="date"
        className="w-auto"
        value={date}
        onChange={(e) => setDate(e.target.value)}
        aria-label="transaction date"
      />
      <NumberInput
        value={qty}
        onChange={setQty}
        placeholder="Số lượng"
        className="w-28"
        ariaLabel="quantity"
      />
      <span className="text-ink-subtle">×</span>
      <NumberInput
        value={price}
        onChange={setPrice}
        placeholder="Đơn giá"
        className="w-32"
        ariaLabel="price"
      />
      <Input
        className="flex-1"
        placeholder="Ghi chú"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <Button variant="primary" size="sm" disabled={saving} type="submit">
        {saving ? "Đang lưu…" : "Lưu"}
      </Button>
      <Button variant="secondary" size="sm" type="button" onClick={onCancel}>
        Hủy
      </Button>
      <div className="w-full">
        <ValuePreview qty={qty} price={price} currency={currency} />
      </div>
    </form>
  );
}
