import { useState } from "react";
import { api, type AssetItemWithPrice } from "../api";
import { CURRENCY_OPTIONS } from "./format";

export function EditForm({ item, onDone }: { item: AssetItemWithPrice; onDone: () => void }) {
  const [name, setName] = useState(item.name);
  const [unit, setUnit] = useState(item.unit ?? "");
  const [symbol, setSymbol] = useState(
    (item.meta?.symbol as string) ?? "",
  );
  const [currency, setCurrency] = useState(item.currency);
  const [currencyCustom, setCurrencyCustom] = useState(
    !CURRENCY_OPTIONS.some((c) => c.code === item.currency) ? item.currency : "",
  );
  const [mode, setMode] = useState(item.valuationMode);
  const [saving, setSaving] = useState(false);
  const finalCurrency = currency === "Khác" ? currencyCustom.trim() || "VND" : currency;
  return (
    <form
      className="mt-3 rounded-lg bg-slate-700/50 p-3 text-sm"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
          const meta = symbol.trim()
            ? { ...(item.meta ?? {}), symbol: symbol.trim().toUpperCase() }
            : item.meta ?? undefined;
          await api.updateAssetItem(item.id, {
            name,
            unit: unit || undefined,
            currency: finalCurrency,
            valuationMode: mode,
            meta,
          });
          onDone();
        } catch (err) {
          alert(err instanceof Error ? err.message : String(err));
        } finally {
          setSaving(false);
        }
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-xs text-slate-400">Tên</label>
        <input className="rounded bg-slate-800 px-2 py-1" value={name} onChange={(e) => setName(e.target.value)} />
        <label className="text-xs text-slate-400">Mã CK</label>
        <input
          className="w-24 rounded bg-slate-800 px-2 py-1"
          placeholder="(không)"
          value={symbol}
          onChange={(e) => setSymbol(e.target.value)}
          aria-label="symbol"
        />
        <label className="text-xs text-slate-400">Đơn vị</label>
        <input className="w-24 rounded bg-slate-800 px-2 py-1" placeholder="(mặc định)" value={unit} onChange={(e) => setUnit(e.target.value)} />
        <label className="text-xs text-slate-400">Tiền tệ</label>
        <select
          className="rounded bg-slate-800 px-2 py-1"
          value={CURRENCY_OPTIONS.some((c) => c.code === currency) ? currency : "Khác"}
          onChange={(e) => setCurrency(e.target.value)}
        >
          {CURRENCY_OPTIONS.map((c) => (
            <option key={c.code} value={c.code}>{c.label}</option>
          ))}
        </select>
        {currency === "Khác" && (
          <input
            className="w-20 rounded bg-slate-800 px-2 py-1"
            placeholder="mã khác"
            value={currencyCustom}
            onChange={(e) => setCurrencyCustom(e.target.value)}
            aria-label="currency custom"
          />
        )}
        <label className="text-xs text-slate-400">Định giá</label>
        <select
          className="rounded bg-slate-800 px-2 py-1"
          value={mode}
          onChange={(e) => setMode(e.target.value as "auto" | "manual" | "cashflow")}
          title="Thủ công: tự nhập giá khi giao dịch. Tự động: có mã CK → lấy giá thị trường. Dòng tiền: tài sản sinh dòng tiền định kỳ (cho thuê, cho vay, điện mặt trời...)"
        >
          <option value="manual">Thủ công</option>
          <option value="auto">Tự động</option>
          <option value="cashflow">Dòng tiền (IRR)</option>
        </select>
        <button disabled={saving} className="rounded bg-emerald-600 px-3 py-1 disabled:opacity-50">
          {saving ? "Đang lưu…" : "Lưu"}
        </button>
      </div>
    </form>
  );
}

