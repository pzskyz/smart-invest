import { useState } from "react";
import { api, type AssetItemWithPrice } from "../api";
import { CURRENCY_OPTIONS } from "./format";
import { Button, Input, Select } from "../ui";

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
      className="mt-3 rounded-panel border border-line bg-panel/60 p-3 text-sm"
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
        <label className="text-xs text-ink-muted" htmlFor={`edit-name-${item.id}`}>Tên</label>
        <Input
          id={`edit-name-${item.id}`}
          className="w-auto"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <label className="text-xs text-ink-muted" htmlFor={`edit-symbol-${item.id}`}>Mã CK</label>
        <Input
          id={`edit-symbol-${item.id}`}
          className="w-24"
          placeholder="(không)"
          value={symbol}
          onChange={(e) => setSymbol(e.target.value)}
          aria-label="symbol"
        />
        <label className="text-xs text-ink-muted" htmlFor={`edit-unit-${item.id}`}>Đơn vị</label>
        <Input
          id={`edit-unit-${item.id}`}
          className="w-24"
          placeholder="(mặc định)"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
        />
        <label className="text-xs text-ink-muted" htmlFor={`edit-currency-${item.id}`}>Tiền tệ</label>
        <Select
          id={`edit-currency-${item.id}`}
          className="w-auto"
          value={CURRENCY_OPTIONS.some((c) => c.code === currency) ? currency : "Khác"}
          onChange={(e) => setCurrency(e.target.value)}
        >
          {CURRENCY_OPTIONS.map((c) => (
            <option key={c.code} value={c.code}>{c.label}</option>
          ))}
        </Select>
        {currency === "Khác" && (
          <Input
            className="w-20"
            placeholder="mã khác"
            value={currencyCustom}
            onChange={(e) => setCurrencyCustom(e.target.value)}
            aria-label="currency custom"
          />
        )}
        <label className="text-xs text-ink-muted" htmlFor={`edit-mode-${item.id}`}>Định giá</label>
        <Select
          id={`edit-mode-${item.id}`}
          className="w-auto"
          value={mode}
          onChange={(e) => setMode(e.target.value as "auto" | "manual" | "cashflow")}
          title="Thủ công: tự nhập giá khi giao dịch. Tự động: có mã CK → lấy giá thị trường. Dòng tiền: tài sản sinh dòng tiền định kỳ (cho thuê, cho vay, điện mặt trời...)"
        >
          <option value="manual">Thủ công</option>
          <option value="auto">Tự động</option>
          <option value="cashflow">Dòng tiền (IRR)</option>
        </Select>
        <Button variant="primary" size="sm" disabled={saving} type="submit">
          {saving ? "Đang lưu…" : "Lưu"}
        </Button>
      </div>
    </form>
  );
}
