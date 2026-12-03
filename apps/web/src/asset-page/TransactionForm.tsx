import { useEffect, useState } from "react";
import { api, type AssetItemWithPrice, type Transaction } from "../api";
import { TRANSACTION_TYPES } from "./format";
import { NumberInput } from "./NumberInput";

export function TransactionForm({ item, onCreated }: { item: AssetItemWithPrice; onCreated: () => void }) {
  // Cashflow item: giao dịch đầu nên là "Vốn góp" (escrow); auto/manual giữ "buy"
  const [type, setType] = useState<string>(
    item.valuationMode === "cashflow" ? "escrow" : "buy",
  );
  const [price, setPrice] = useState("");
  const [qty, setQty] = useState("");
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [fetchingPrice, setFetchingPrice] = useState(false);

  // Auto-fill price khi item valuationMode = "auto" và có latestPrice
  useEffect(() => {
    if (item.valuationMode === "auto" && item.latestPrice) {
      setPrice(item.latestPrice);
    }
  }, [item.latestPrice, item.valuationMode]);

  return (
    <form
      className="mt-3 rounded-lg bg-slate-700/50 p-3 text-sm"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
          await api.createTransaction(item.id, {
            type: type as Transaction["type"],
            price: price || undefined,
            qty: qty || undefined,
            date: date ? new Date(date).toISOString() : undefined,
            note: note || undefined,
          });
          setPrice("");
          setQty("");
          setNote("");
          setType("buy");
          setDate(today);
          onCreated();
        } catch (err) {
          alert(err instanceof Error ? err.message : String(err));
        } finally {
          setSaving(false);
        }
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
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
          className="w-36 rounded bg-slate-800 px-2 py-1"
          ariaLabel="price"
        />
        {item.valuationMode === "auto" && (
          <button
            type="button"
            className="rounded bg-slate-600 px-2 py-1 text-xs hover:bg-slate-500"
            onClick={async () => {
              setFetchingPrice(true);
              try {
                // Lấy symbol từ item.meta — nếu có thì gọi API lấy giá thật
                const sym = item.meta?.symbol as string | undefined;
                if (sym) {
                  const quote = await api.fetchQuote(sym);
                  setPrice(quote.price);
                } else {
                  // Fallback: đọc latestPrice từ DB nếu không có symbol
                  const items = await api.listAssetItems(item.groupId);
                  const updated = items.find((i) => i.id === item.id);
                  if (updated?.latestPrice) {
                    setPrice(updated.latestPrice);
                  } else {
                    alert("Chưa có mã CK — bấm Sửa để thêm mã, hoặc nhập giá thủ công");
                  }
                }
              } catch (err) {
                alert(err instanceof Error ? err.message : String(err));
              } finally {
                setFetchingPrice(false);
              }
            }}
          >
            {fetchingPrice ? "…" : "↻ Giá"}
          </button>
        )}
        <input
          className="flex-1 rounded bg-slate-800 px-2 py-1"
          placeholder="Ghi chú (tuỳ chọn)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <button disabled={saving} className="rounded bg-indigo-600 px-3 py-1 disabled:opacity-50">
          {saving ? "Đang thêm…" : "+ Giao dịch"}
        </button>
      </div>
    </form>
  );
}

