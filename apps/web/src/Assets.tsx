import { useCallback, useEffect, useState } from "react";
import {
  api,
  type AssetClass,
  type AssetGroup,
  type AssetItemWithPrice,
  type Transaction,
} from "./api";

const DEFAULT_USER_ID = "65804a08-9165-4d0a-a64a-920e1570493a";

const TRANSACTION_TYPES: Record<string, string> = {
  buy: "Mua",
  sell: "Bán",
  deposit: "Nạp",
  withdraw: "Rút",
  interest: "Lãi",
  dividend: "Cổ tức",
  rental_income: "Thuê",
  revaluation: "Định giá lại",
  fee: "Phí",
  other: "Khác",
  escrow: "Vốn góp",
};

const FORMAT_VND = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

const FORMAT_NUM = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });

// ── Multi-currency & cashflow support (sếp feature: 2026-10) ─────────────────
const CURRENCY_OPTIONS = [
  { code: "VND", label: "VND ₫", suffix: "₫" },
  { code: "USD", label: "USD $", suffix: "$" },
  { code: "SJC", label: "SJC (vàng)", suffix: "đ/pg" },
  { code: "Khác", label: "Khác...", suffix: "" },
] as const;

// Asset class → mặc định currency + valuationMode khi tạo mới (sếp chọn auto-suggest)
// mode = 'auto' → có symbol lấy giá thị trường; 'cashflow' → dòng tiền định kỳ (IRR);
// undefined → manual (thủ công).
const CLASS_DEFAULTS: Record<string, { currency: string; mode: "auto" | "cashflow" | undefined }> = {
  securities: { currency: "VND", mode: "auto" },
  crypto: { currency: "USD", mode: "auto" },
  gold: { currency: "SJC", mode: "auto" },
  cash: { currency: "VND", mode: undefined },
  insurance: { currency: "VND", mode: undefined },
  debt: { currency: "VND", mode: undefined },
  real_estate: { currency: "VND", mode: "cashflow" },
  loan_receivable: { currency: "VND", mode: "cashflow" },
  vehicle: { currency: "VND", mode: "cashflow" },
  other: { currency: "VND", mode: "cashflow" },
};

function currencySuffix(currency: string): string {
  return CURRENCY_OPTIONS.find((c) => c.code === currency)?.suffix ?? "";
}

// Rút gọn số tiền theo currency:
// VND → "2,5 tr ₫" / "1,5 tỷ ₫"; USD → "$2.5k" / "$1.2M" / "$1.5B";
// SJC → hiển thị raw "X chỉ Y trăm" (đơn vị VND/lượng chỉ); Khác → raw + unit.
function formatCompact(val: number, currency: string, unit?: string | null): string {
  const abs = Math.abs(val);
  if (currency === "USD") {
    if (abs >= 1_000_000_000) return `$${FORMAT_NUM.format(val / 1_000_000_000)}B`;
    if (abs >= 1_000_000) return `$${FORMAT_NUM.format(val / 1_000_000)}M`;
    if (abs >= 1_000) return `$${FORMAT_NUM.format(val / 1_000)}k`;
    return `$${FORMAT_NUM.format(val)}`;
  }
  if (currency === "SJC") {
    // Vàng: hiển thị giá trị VND nguyên + đ/lượng/pg để trung tính (dashboard sẽ convert sau)
    return `${FORMAT_NUM.format(val)} đ/pg${unit ? ` (${unit})` : ""}`;
  }
  if (currency === "VND") {
    if (abs >= 1_000_000_000) return `${FORMAT_NUM.format(val / 1_000_000_000)} tỷ ₫`;
    if (abs >= 1_000_000) return `${FORMAT_NUM.format(val / 1_000_000)} tr ₫`;
    if (abs >= 1_000) return `${FORMAT_NUM.format(val / 1_000)}k ₫`;
    return FORMAT_VND.format(val);
  }
  // Khác: hiển thị raw + đơn vị
  return `${FORMAT_NUM.format(val)} ${unit ?? currencySuffix(currency)}`.trim();
}

// ── IRR (XIRR) cho tài sản dòng tiền ──────────────────────────────────────
// Tính XIRR bằng Newton-Raphson trên NPV(dated cashflow) = 0.
// cashflows: mảng { date, amount } (amount < 0 = dòng vốn ra, > 0 = dòng tiền thu).
// Trả về null nếu < 2 dòng tiền hoặc không hội tụ.
function computeXIRR(
  cashflows: { date: Date; amount: number }[],
  guess = 0.1,
  maxIter = 100,
): number | null {
  if (cashflows.length < 2) return null;
  const t0 = cashflows[0].date.getTime();
  //NPV(x) = sum(amount_i / (1+x)^((t_i - t0)/365))
  const npv = (x: number): number => {
    let sum = 0;
    for (const cf of cashflows) {
      const years = (cf.date.getTime() - t0) / (365.24 * 24 * 3600 * 1000);
      sum += cf.amount / Math.pow(1 + x, years);
    }
    return sum;
  };
  const dnpv = (x: number): number => {
    let sum = 0;
    for (const cf of cashflows) {
      const years = (cf.date.getTime() - t0) / (365.24 * 24 * 3600 * 1000);
      sum -= (years * cf.amount) / Math.pow(1 + x, years + 1);
    }
    return sum;
  };
  let x = guess;
  for (let i = 0; i < maxIter; i++) {
    const f = npv(x);
    const df = dnpv(x);
    if (Math.abs(f) < 1e-6) return x * 100; // %
    if (Math.abs(df) < 1e-12) break;
    const xNext = x - f / df;
    if (!Number.isFinite(xNext)) break;
    if (Math.abs(xNext - x) < 1e-8) return xNext * 100;
    x = xNext;
    // Newton-Raphson diverges guard
    if (x < -0.9999) x = -0.9999;
    if (x > 1e6) break;
  }
  // Kiểm tra hội tụ cuối
  return Math.abs(npv(x)) < 1 ? x * 100 : null;
}

// Format số lượng: bỏ số 0 lẻ, ví dụ "2500000.00000000" → "2.500.000"
function formatQty(raw: string | null): string {
  if (!raw) return "";
  const n = Number(raw);
  if (!Number.isFinite(n)) return raw;
  return FORMAT_NUM.format(n);
}

// Format đơn giá: có thể là VND hoặc số thập phân, ví dụ "25.5" → "25,5"
function formatPrice(raw: string | null): string {
  if (!raw) return "";
  const n = Number(raw);
  if (!Number.isFinite(n)) return raw;
  return FORMAT_NUM.format(n);
}

// Tính toán tổng quan cho item từ danh sách giao dịch
type ItemSummary = {
  qtyHeld: number;        // số lượng đang giữ (buy - sell)
  avgCost: number;        // giá vốn trung bình mỗi đơn vị
  totalCost: number;      // tổng tiền vốn đã bỏ ra (buy + escrow + deposit)
  currentPrice: number | null;  // giá hiện tại (latestPrice nếu có)
  currentValue: number | null;  // giá trị hiện tại = qtyHeld × currentPrice
  totalPnl: number | null;      // lãi/lỗ = currentValue - totalCost
  pnlPct: number | null;        // % lãi/lỗ
  // ── Cashflow-mode fields (cho tài sản dòng tiền: cho thuê, cho vay, điện mặt trời...)
  totalCashflowReceived: number;  // tổng dòng tiền đã thu (interest+dividend+rental_income)
  monthsHeld: number;             // số tháng đã vận hành (từ giao dịch đầu tới nay)
  simpleROIAnnual: number | null;  // ROI năm đơn giản = (cashflow / vốn) × (12 / tháng)
  irrEstimate: number | null;     // XIRR ước tính trên dòng vốn + dòng tiền dated
};

function calcItemSummary(
  txs: Transaction[],
  latestPrice: string | null,
  item?: AssetItemWithPrice,
): ItemSummary {
  let qtyHeld = 0;
  let totalCost = 0;
  let totalCashflowReceived = 0;
  let firstTxDate: Date | null = null;
  let lastTxDate: Date | null = null;
  // Cashflow events cho XIRR: dòng vốn ra (âm), dòng tiền thu (dương)
  const cfEvents: { date: Date; amount: number }[] = [];
  for (const t of txs) {
    const qty = Number(t.qty ?? 0);
    const price = Number(t.price ?? 0);
    const amount = qty * price; // có thể 0 cho tx chỉ note
    const d = new Date(t.date);
    if (!firstTxDate || d < firstTxDate) firstTxDate = d;
    if (!lastTxDate || d > lastTxDate) lastTxDate = d;
    if (t.type === "buy" || t.type === "deposit") {
      qtyHeld += qty;
      totalCost += amount;
    } else if (t.type === "escrow") {
      // Vốn góp cho tài sản dòng tiền: không tính qty, chỉ tính vốn
      totalCost += amount;
      cfEvents.push({ date: d, amount: -amount }); // dòng vốn ra
    } else if (t.type === "sell" || t.type === "withdraw") {
      qtyHeld -= qty;
    } else if (t.type === "interest" || t.type === "dividend" || t.type === "rental_income") {
      totalCashflowReceived += amount;
      cfEvents.push({ date: d, amount }); // dòng tiền thu
    }
  }
  const now = new Date();
  const baseDate = firstTxDate ?? now;
  const monthsHeld = Math.max(
    0,
    Math.round(((now.getTime() - baseDate.getTime()) / (30.44 * 24 * 3600 * 1000)) * 10) / 10,
  );
  // ROI năm đơn giản: (dòng tiền / vốn) × (12 / tháng vận hành)
  const simpleROIAnnual =
    totalCost > 0 && totalCashflowReceived > 0 && monthsHeld > 0
      ? (totalCashflowReceived / totalCost) * (12 / monthsHeld) * 100
      : null;
  // IRR chỉ tính cho cashflow mode (cần ≥2 cf events và có cả dòng vốn + dòng thu)
  let irrEstimate: number | null = null;
  if (item?.valuationMode === "cashflow" && cfEvents.length >= 2) {
    irrEstimate = computeXIRR(cfEvents);
  }
  const avgCost = qtyHeld > 0 ? totalCost / qtyHeld : 0;
  const currentPrice = latestPrice ? Number(latestPrice) : null;
  const currentValue = currentPrice !== null ? qtyHeld * currentPrice : null;
  const totalPnl = currentValue !== null ? currentValue - totalCost : null;
  const pnlPct = totalCost > 0 && totalPnl !== null ? (totalPnl / totalCost) * 100 : null;
  return {
    qtyHeld, avgCost, totalCost, currentPrice, currentValue, totalPnl, pnlPct,
    totalCashflowReceived, monthsHeld, simpleROIAnnual, irrEstimate,
  };
}

// Ô input có format số khi rời ô (onBlur) — gõ thoải mái, lưu raw
// Hỗ trợ cả số thập phân nhỏ (0.09 BTC) và số lớn (2.500.000 VND)
function NumberInput({
  value,
  onChange,
  placeholder,
  className,
  ariaLabel,
}: {
  value: string;
  onChange: (raw: string) => void;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
}) {
  // display: hiện có dấu phân cách khi không focus, raw khi đang focus
  const [focused, setFocused] = useState(false);
  const [display, setDisplay] = useState(() => {
    const n = Number(value);
    return value && Number.isFinite(n) ? FORMAT_NUM.format(n) : value;
  });

  useEffect(() => {
    const n = Number(value);
    if (!focused) {
      setDisplay(value && Number.isFinite(n) ? FORMAT_NUM.format(n) : value);
    }
  }, [value, focused]);

  return (
    <input
      className={className}
      placeholder={placeholder}
      value={display}
      aria-label={ariaLabel}
      onFocus={() => {
        setFocused(true);
        const n = Number(value);
        setDisplay(value && Number.isFinite(n) ? String(n) : value);
      }}
      onChange={(e) => {
        // Khi đang focus: hiển thị nguyên값 người dùng gõ, chỉ giữ ký tự hợp lệ
        const raw = e.target.value.replace(/[^\d.,]/g, "");
        setDisplay(raw);
        // value đã là raw (dấu chấm = thập phân vì đang ở mode focus)
        // Người dùng gõ dấu phẩy → đổi thành chấm cho backend
        onChange(raw.replace(/,/g, "."));
      }}
      onBlur={() => {
        setFocused(false);
        const n = Number(value);
        setDisplay(value && Number.isFinite(n) ? FORMAT_NUM.format(n) : value);
      }}
    />
  );
}

type ItemWithTransactions = {
  item: AssetItemWithPrice;
  txs: Transaction[];
  showTxForm: boolean;
  editing: boolean;
  editingTxId: number | null;
};

export default function App() {
  const [userId, setUserId] = useState(DEFAULT_USER_ID);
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

  // Mode tuyệt quyết: có symbol → auto; không → dùng defaults của class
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
        <select
          className="rounded bg-slate-800 px-2 py-1.5"
          value={classCode}
          onChange={(e) => onClassChange(e.target.value)}
          aria-label="asset class"
        >
          {classes.map((c) => (
            <option key={c.id} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          className="flex-1 rounded bg-slate-800 px-3 py-1.5"
          placeholder="Tên (vd: VCB, FPT, SJC vàng, Điện mặt trời...)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-label="tên tài sản"
        />
        <input
          className="w-28 rounded bg-slate-800 px-3 py-1.5"
          placeholder="Mã CK (vd: VCB)"
          value={symbol}
          onChange={(e) => setSymbol(e.target.value)}
          aria-label="symbol"
        />
        <input
          className="w-24 rounded bg-slate-800 px-3 py-1.5"
          placeholder="Đơn vị"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          aria-label="đơn vị"
        />
        <select
          className="rounded bg-slate-800 px-2 py-1.5"
          value={CURRENCY_OPTIONS.some((c) => c.code === currency) ? currency : "Khác"}
          onChange={(e) => setCurrency(e.target.value)}
          aria-label="currency"
        >
          {CURRENCY_OPTIONS.map((c) => (
            <option key={c.code} value={c.code}>{c.label}</option>
          ))}
        </select>
        {currency === "Khác" && (
          <input
            className="w-20 rounded bg-slate-800 px-3 py-1.5"
            placeholder="mã khác"
            value={currencyCustom}
            onChange={(e) => setCurrencyCustom(e.target.value)}
            aria-label="currency custom"
          />
        )}
        <button disabled={saving} className="rounded bg-emerald-600 px-4 py-1.5 hover:bg-emerald-500 disabled:opacity-50">
          {saving ? "Đang thêm…" : "+ Tài sản"}
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm text-slate-400">
        <span className="text-xs">
          {mode === "auto" ? "Định giá tự động (theo mã CK)" : mode === "cashflow" ? "Dòng tiền (IRR)" : "Định giá thủ công"} · Giao dịch{mode === "cashflow" ? " vốn góp" : " mua"}:
        </span>
        <NumberInput
          value={qty}
          onChange={setQty}
          placeholder="Số lượng"
          className="w-28 rounded bg-slate-800 px-2 py-1"
          ariaLabel="quick quantity"
        />
        <span>×</span>
        <NumberInput
          value={price}
          onChange={setPrice}
          placeholder="Đơn giá"
          className="w-36 rounded bg-slate-800 px-2 py-1"
          ariaLabel="quick price"
        />
        <input
          type="date"
          className="rounded bg-slate-800 px-2 py-1"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          aria-label="transaction date"
        />
        <span className="text-xs italic">(để trống số lượng nếu chưa {mode === "cashflow" ? "góp vốn" : "mua"})</span>
      </div>
    </form>
  );
}

function EditForm({ item, onDone }: { item: AssetItemWithPrice; onDone: () => void }) {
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

function TransactionForm({ item, onCreated }: { item: AssetItemWithPrice; onCreated: () => void }) {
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

function TxEditForm({ tx, onDone, onCancel }: { tx: Transaction; onDone: () => void; onCancel: () => void }) {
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
