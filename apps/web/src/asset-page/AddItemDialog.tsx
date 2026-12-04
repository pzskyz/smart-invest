import { useEffect, useState } from "react";
import { PRESET_ASSET_GROUPS } from "@smart-invest/shared";
import { api, type AssetClass } from "../api";
import { CLASS_DEFAULTS, CURRENCY_OPTIONS } from "./format";
import { NumberInput } from "./NumberInput";
import ValuePreview from "./ValuePreview";
import { Button, Field, Input, Modal, Notice, Select } from "../ui";

export interface AddItemDialogProps {
  open: boolean;
  classes: AssetClass[];
  /** Loại tài sản chọn sẵn (khi bấm "Thêm" từ một nhóm). */
  initialClassCode?: string;
  /** si-assets-4 (D2): điền sẵn tên + mã khi bấm "Thêm vào tài sản của tôi" từ khối sản phẩm tham khảo. */
  prefill?: { name: string; symbol: string | null };
  onClose: () => void;
  onCreated: () => void;
}

const today = () => new Date().toISOString().slice(0, 10);

/** Gợi ý ô "Mã" theo loại — nói rõ loại nào định giá tự động được và nguồn nào (si-assets-3). */
const SYMBOL_HINT: Record<string, string> = {
  securities: "Mã chứng khoán (vd VCB, FPT) → định giá tự động theo giá thị trường",
  crypto: "Mã coin (vd BTC, ETH) → định giá tự động theo CoinGecko, quy đổi sang tiền tệ của khoản",
  gold: "Vàng không cần mã — định giá tự động theo giá vàng thế giới quy đổi (chưa gồm chênh lệch trong nước)",
  other: "Loại này chưa định giá tự động — nhập tay, định giá lại sau",
};

/** Tên nhóm định sẵn mà tài sản sẽ rơi vào (theo loại) — cho người dùng thấy trước. */
function groupNameFor(classCode: string): string {
  return PRESET_ASSET_GROUPS.find((p) => p.classCode === classCode)?.name ?? "Khác";
}

/**
 * AddItemDialog — hộp thoại "Thêm tài sản" (si-assets-1, D5).
 *
 * Chỉ hiện khi người dùng bấm nút "Thêm tài sản" — KHÔNG còn ô nhập nằm sẵn
 * trong từng nhóm. Tài sản tự vào nhóm định sẵn theo loại (không có ô chọn nhóm).
 */
export default function AddItemDialog({ open, classes, initialClassCode, prefill, onClose, onCreated }: AddItemDialogProps) {
  const [name, setName] = useState("");
  const [classCode, setClassCode] = useState(initialClassCode ?? "securities");
  const [unit, setUnit] = useState("");
  const [symbol, setSymbol] = useState("");
  const [currency, setCurrency] = useState(CLASS_DEFAULTS[initialClassCode ?? "securities"]?.currency ?? "VND");
  const [currencyCustom, setCurrencyCustom] = useState("");
  const [qty, setQty] = useState("");
  const [price, setPrice] = useState("");
  const [date, setDate] = useState(today);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Mỗi lần mở lại hộp thoại: xoá trắng và chọn sẵn loại theo nhóm đã bấm.
  useEffect(() => {
    if (!open) return;
    const code = initialClassCode ?? "securities";
    setName(prefill?.name ?? "");
    setClassCode(code);
    setUnit("");
    setSymbol(prefill?.symbol ?? "");
    setCurrency(CLASS_DEFAULTS[code]?.currency ?? "VND");
    setCurrencyCustom("");
    setQty("");
    setPrice("");
    setDate(today());
    setError(null);
  }, [open, initialClassCode, prefill]);

  const finalCurrency = currency === "Khác" ? currencyCustom.trim() || "VND" : currency;
  const defaults = CLASS_DEFAULTS[classCode] ?? { currency: "VND", mode: undefined };
  // Mode tuyệt đối: có symbol → auto; không → dùng defaults của class
  const mode = symbol.trim() ? "auto" : defaults.mode;

  function onClassChange(code: string) {
    setClassCode(code);
    setCurrency(CLASS_DEFAULTS[code]?.currency ?? "VND");
    setCurrencyCustom("");
  }

  return (
    <Modal open={open} title="Thêm tài sản" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim() || !classCode) return;
          setSaving(true);
          setError(null);
          try {
            // KHÔNG gửi groupId: server tự đặt vào nhóm định sẵn theo loại tài sản.
            await api.createItemQuick({
              assetClassCode: classCode,
              name: name.trim(),
              currency: finalCurrency,
              unit: unit.trim() || undefined,
              valuationMode: mode,
              meta: symbol.trim() ? { symbol: symbol.trim().toUpperCase() } : undefined,
              qty: qty || undefined,
              price: price || undefined,
              date: date ? new Date(date).toISOString() : undefined,
            });
            onCreated();
            onClose();
          } catch (err) {
            setError(err instanceof Error ? err.message : String(err));
          } finally {
            setSaving(false);
          }
        }}
      >
        <Field label="Loại tài sản" htmlFor="add-item-class" hint={`Sẽ vào nhóm: ${groupNameFor(classCode)}`}>
          <Select id="add-item-class" value={classCode} onChange={(e) => onClassChange(e.target.value)} aria-label="asset class">
            {classes.map((c) => (
              <option key={c.id} value={c.code}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Tên tài sản" htmlFor="add-item-name" required>
          <Input
            id="add-item-name"
            placeholder="vd: VCB, FPT, SJC vàng, Điện mặt trời…"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="tên tài sản"
          />
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Mã (nếu có)" htmlFor="add-item-symbol" hint={SYMBOL_HINT[classCode] ?? SYMBOL_HINT.other}>
            <Input id="add-item-symbol" placeholder="vd: VCB, BTC" value={symbol} onChange={(e) => setSymbol(e.target.value)} aria-label="symbol" />
          </Field>
          <Field label="Đơn vị" htmlFor="add-item-unit">
            <Input id="add-item-unit" placeholder="vd: cổ phiếu, chỉ, lượng" value={unit} onChange={(e) => setUnit(e.target.value)} aria-label="đơn vị" />
          </Field>
        </div>

        <Field label="Tiền tệ" htmlFor="add-item-currency">
          <Select
            id="add-item-currency"
            value={CURRENCY_OPTIONS.some((c) => c.code === currency) ? currency : "Khác"}
            onChange={(e) => setCurrency(e.target.value)}
            aria-label="currency"
          >
            {CURRENCY_OPTIONS.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
        {currency === "Khác" ? (
          <Field label="Mã tiền tệ khác" htmlFor="add-item-currency-custom">
            <Input id="add-item-currency-custom" placeholder="vd: EUR" value={currencyCustom} onChange={(e) => setCurrencyCustom(e.target.value)} aria-label="currency custom" />
          </Field>
        ) : null}

        <div className="rounded-control border border-line bg-raised/40 p-3">
          <p className="mb-2 text-xs text-ink-muted">
            {mode === "auto" ? "Định giá tự động (theo mã)" : mode === "cashflow" ? "Dòng tiền (IRR)" : "Định giá thủ công"} · Giao dịch
            {mode === "cashflow" ? " vốn góp" : " mua"} (để trống nếu chưa {mode === "cashflow" ? "góp vốn" : "mua"})
          </p>
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Số lượng" htmlFor="add-item-qty" className="w-28">
              <NumberInput id="add-item-qty" value={qty} onChange={setQty} placeholder="Số lượng" ariaLabel="quick quantity" />
            </Field>
            <span className="pb-2 text-ink-muted" aria-hidden="true">
              ×
            </span>
            <Field label="Đơn giá" htmlFor="add-item-price" className="w-36">
              <NumberInput id="add-item-price" value={price} onChange={setPrice} placeholder="Đơn giá" ariaLabel="quick price" />
            </Field>
            <Field label="Ngày" htmlFor="add-item-date" className="w-auto">
              <Input id="add-item-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="transaction date" />
            </Field>
          </div>
          <div className="mt-2">
            <ValuePreview qty={qty} price={price} currency={finalCurrency} />
          </div>
        </div>

        {error ? (
          <Notice tone="caution" role="alert">
            {error}
          </Notice>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Hủy
          </Button>
          <Button variant="primary" type="submit" disabled={saving || !name.trim()}>
            {saving ? "Đang thêm…" : "Thêm tài sản"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
