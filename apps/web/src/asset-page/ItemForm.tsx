import { useState } from "react";
import { api, type AssetClass } from "../api";
import { CLASS_DEFAULTS, CURRENCY_OPTIONS } from "./format";
import { NumberInput } from "./NumberInput";
import { Button, Input, Select } from "../ui";

export function ItemForm({
  groupId,
  classes,
  onCreated,
}: {
  groupId: number;
  classes: AssetClass[];
  onCreated: () => void;
}) {
  const [name, setName] = useState("");
  const [classCode, setClassCode] = useState("securities");
  const [unit, setUnit] = useState("");
  const [symbol, setSymbol] = useState("");
  const initialDefault = CLASS_DEFAULTS["securities"] ?? { currency: "VND", mode: undefined };
  const [currency, setCurrency] = useState(initialDefault.currency);
  const [currencyCustom, setCurrencyCustom] = useState("");
  const [qty, setQty] = useState("");
  const [price, setPrice] = useState("");
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [saving, setSaving] = useState(false);
  const finalCurrency = currency === "Khác" ? currencyCustom.trim() || "VND" : currency;
  const defaults = CLASS_DEFAULTS[classCode] ?? { currency: "VND", mode: undefined };

  // Khi đổi class → auto-suggest currency + mode (chỉ khi user chưa tinh chỉnh currency)
  function onClassChange(code: string) {
    setClassCode(code);
    const d = CLASS_DEFAULTS[code] ?? { currency: "VND", mode: undefined };
    setCurrency(d.currency);
    if (d.currency !== "Khác") setCurrencyCustom("");
  }

  // Mode tuyệt đối: có symbol → auto; không → dùng defaults của class
  const mode = symbol.trim() ? "auto" : defaults.mode;

  return (
    <form
      className="mt-2 space-y-1"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!name.trim() || !classCode) return;
        setSaving(true);
        try {
          await api.createItemQuick({
            groupId,
            assetClassCode: classCode,
            name: name.trim(),
            currency: finalCurrency,
            unit: unit.trim() || undefined,
            // Nếu có symbol → set auto valuation + meta.symbol để truy giá
            // Nếu không có symbol → dùng default mode của class (vd cashflow cho real_estate)
            valuationMode: mode,
            meta: symbol.trim() ? { symbol: symbol.trim().toUpperCase() } : undefined,
            qty: qty || undefined,
            price: price || undefined,
            date: date ? new Date(date).toISOString() : undefined,
          });
          setName("");
          setUnit("");
          setSymbol("");
          setQty("");
          setPrice("");
          setDate(today);
          onCreated();
        } catch (err) {
          alert(err instanceof Error ? err.message : String(err));
        } finally {
          setSaving(false);
        }
      }}
    >
      <div className="flex flex-wrap gap-2">
        <Select
          className="w-auto"
          value={classCode}
          onChange={(e) => onClassChange(e.target.value)}
          aria-label="asset class"
        >
          {classes.map((c) => (
            <option key={c.id} value={c.code}>
              {c.name}
            </option>
          ))}
        </Select>
        <Input
          className="flex-1"
          placeholder="Tên (vd: VCB, FPT, SJC vàng, Điện mặt trời...)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-label="tên tài sản"
        />
        <Input
          className="w-28"
          placeholder="Mã CK (vd: VCB)"
          value={symbol}
          onChange={(e) => setSymbol(e.target.value)}
          aria-label="symbol"
        />
        <Input
          className="w-24"
          placeholder="Đơn vị"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          aria-label="đơn vị"
        />
        <Select
          className="w-auto"
          value={CURRENCY_OPTIONS.some((c) => c.code === currency) ? currency : "Khác"}
          onChange={(e) => setCurrency(e.target.value)}
          aria-label="currency"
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
        <Button variant="primary" disabled={saving} type="submit">
          {saving ? "Đang thêm…" : "+ Tài sản"}
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
        <span className="text-xs">
          {mode === "auto" ? "Định giá tự động (theo mã CK)" : mode === "cashflow" ? "Dòng tiền (IRR)" : "Định giá thủ công"} · Giao dịch{mode === "cashflow" ? " vốn góp" : " mua"}:
        </span>
        <NumberInput
          value={qty}
          onChange={setQty}
          placeholder="Số lượng"
          className="w-28"
          ariaLabel="quick quantity"
        />
        <span>×</span>
        <NumberInput
          value={price}
          onChange={setPrice}
          placeholder="Đơn giá"
          className="w-36"
          ariaLabel="quick price"
        />
        <Input
          type="date"
          className="w-auto"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          aria-label="transaction date"
        />
        <span className="text-xs italic">(để trống số lượng nếu chưa {mode === "cashflow" ? "góp vốn" : "mua"})</span>
      </div>
    </form>
  );
}
