import type { AssetClass, AssetGroup, AssetItemWithPrice, Transaction } from "../api";
import { api } from "../api";
import { FORMAT_NUM, FORMAT_VND, TRANSACTION_TYPES, formatCompact, formatPrice, formatQty } from "./format";
import { calcItemSummary } from "./itemSummary";
import { ItemForm } from "./ItemForm";
import { EditForm } from "./EditForm";
import { TransactionForm } from "./TransactionForm";
import { TxEditForm } from "./TxEditForm";
import { Button, Card } from "../ui";

export interface ItemWithTransactions {
  item: AssetItemWithPrice;
  txs: Transaction[];
  showTxForm: boolean;
  editing: boolean;
  editingTxId: number | null;
}

/** Trường trạng thái UI có thể bật/tắt trên 1 tài sản. */
export type ItemToggle = "editing" | "showTxForm" | "editingTxId";

export interface AssetGroupPanelProps {
  group: AssetGroup;
  classes: AssetClass[];
  items: ItemWithTransactions[];
  /** Bật/tắt trạng thái UI của 1 tài sản (editing / showTxForm / editingTxId). */
  onToggle: (itemId: number, field: ItemToggle, value: number | boolean | null) => void;
  /** Nạp lại danh sách tài sản của nhóm. */
  reload: () => void;
  /** Thông báo ngắn cho người dùng. */
  toast: (msg: string) => void;
  /** Báo lỗi lên trang. */
  onError: (msg: string) => void;
}

/**
 * AssetGroupPanel — 1 nhóm tài sản: tiêu đề + nút xóa nhóm + form thêm tài
 * sản + danh sách tài sản kèm lịch sử giao dịch (tách từ Assets.tsx ở
 * si-ui-2 để file gọn).
 */
export default function AssetGroupPanel({
  group,
  classes,
  items,
  onToggle,
  reload,
  toast,
  onError,
}: AssetGroupPanelProps) {
  const className = (classId: number) => classes.find((c) => c.id === classId)?.name ?? "?";

  return (
    <Card className="p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-lg font-semibold">{group.name}</h3>
        <Button
          variant="secondary"
          size="sm"
          onClick={async () => {
            try {
              await api.deleteAssetGroup(group.id);
              reload();
              toast("Đã xóa nhóm");
            } catch (err) {
              onError(err instanceof Error ? err.message : String(err));
            }
          }}
        >
          Xóa nhóm
        </Button>
      </div>

      <ItemForm groupId={group.id} classes={classes} onCreated={() => { reload(); toast("Đã thêm tài sản"); }} />

      <ul className="mt-4 space-y-3">
        {items.map(({ item, txs, showTxForm, editing, editingTxId }) => {
          const summary = calcItemSummary(txs, item.latestPrice, item);
          return (
          <li key={item.id} className="rounded-panel border border-line bg-raised/50 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <span className="text-lg font-medium">{item.name}</span>
                {item.meta?.symbol != null && (
                  <span className="ml-1.5 rounded-control bg-panel px-1.5 py-0.5 text-xs font-mono text-ink-muted">
                    {String(item.meta.symbol)}
                  </span>
                )}
                {item.unit && <span className="ml-1 text-sm text-ink-muted">({item.unit})</span>}
                <div className="mt-0.5 text-xs text-ink-muted">
                  {className(item.classId)} · {item.currency}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 text-sm">
                <Button
                  variant="secondary"
                  size="sm"
                  data-testid={`edit-${item.id}`}
                  onClick={() => onToggle(item.id, "editing", !editing)}
                >
                  {editing ? "Hủy" : "Sửa"}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  data-testid={`del-${item.id}`}
                  onClick={async () => {
                    try {
                      await api.deleteAssetItem(item.id);
                      reload();
                      toast("Đã xóa tài sản");
                    } catch (err) {
                      onError(err instanceof Error ? err.message : String(err));
                    }
                  }}
                >
                  Xóa
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  data-testid={`tx-${item.id}`}
                  onClick={() => onToggle(item.id, "showTxForm", !showTxForm)}
                >
                  {showTxForm ? "Đóng" : "+ Giao dịch"}
                </Button>
              </div>
            </div>

            {(summary.qtyHeld > 0 || item.valuationMode === "cashflow") && (
              <div className="mt-2 flex min-w-0 flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
                {item.valuationMode !== "cashflow" && (
                  <>
                    <span>Đang giữ: <span className="font-medium text-ink">{formatQty(String(summary.qtyHeld))}{item.unit ? ` ${item.unit}` : ""}</span></span>
                    <span>Giá vốn TB: <span className="font-medium text-ink">{summary.avgCost > 0 ? FORMAT_NUM.format(summary.avgCost) : "—"}</span></span>
                    <span>Tổng vốn: <span className="font-medium text-ink">{summary.totalCost > 0 ? formatCompact(summary.totalCost, item.currency, item.unit) : "—"}</span></span>
                    {summary.currentPrice !== null && (
                      <>
                        <span>Giá hiện tại: <span className="font-medium text-ink">{FORMAT_NUM.format(summary.currentPrice)}</span></span>
                        <span>Giá trị: <span className="font-medium text-ink">{summary.currentValue !== null ? formatCompact(summary.currentValue, item.currency, item.unit) : "—"}</span></span>
                        {summary.totalPnl !== null && (
                          // Dấu ▲/▼ + dấu +/− nói lên chiều lãi/lỗ;
                          // màu TRUNG TÍNH (không xanh/đỏ ám chỉ tốt-xấu).
                          <span className="font-medium text-ink">
                            {summary.totalPnl >= 0 ? "▲" : "▼"} {formatCompact(Math.abs(summary.totalPnl), item.currency, item.unit)}
                            {summary.pnlPct !== null && ` (${summary.pnlPct >= 0 ? "+" : ""}${FORMAT_NUM.format(summary.pnlPct)}%)`}
                          </span>
                        )}
                      </>
                    )}
                    {summary.currentPrice === null && item.valuationMode === "auto" && (
                      <span className="italic text-ink-subtle">
                        {item.meta?.symbol
                          ? `chưa có giá snapshot cho mã ${item.meta.symbol as string}`
                          : "chưa có mã CK — bấm Sửa để thêm"}
                      </span>
                    )}
                  </>
                )}
                {item.valuationMode === "cashflow" && (
                  <>
                    <span>Vốn gốc: <span className="font-medium text-ink">{summary.totalCost > 0 ? formatCompact(summary.totalCost, item.currency, item.unit) : "—"}</span></span>
                    <span>Dòng tiền đã thu: <span className="font-medium text-ink">{summary.totalCashflowReceived > 0 ? formatCompact(summary.totalCashflowReceived, item.currency, item.unit) : "—"}</span></span>
                    <span>Số tháng vận hành: <span className="font-medium text-ink">{summary.monthsHeld > 0 ? summary.monthsHeld : "—"}</span></span>
                    <span title="Tỷ suất sinh lời năm đơn giản = (dòng tiền / vốn) × (12 / tháng)">ROI năm: <span className="font-medium text-ink">{summary.simpleROIAnnual !== null ? `${FORMAT_NUM.format(summary.simpleROIAnnual)}%` : "—"}</span></span>
                    <span title="Tỷ suất sinh lời nội bộ (XIRR) trên dòng vốn + dòng tiền có ngày">IRR: <span className="font-medium text-ink">{summary.irrEstimate !== null ? `${FORMAT_NUM.format(summary.irrEstimate)}%` : "—"}</span></span>
                  </>
                )}
              </div>
            )}

            {editing && <EditForm item={item} onDone={() => { reload(); toast("Đã cập nhật"); }} />}
            {showTxForm && (
              <TransactionForm item={item} onCreated={() => { reload(); toast("Đã thêm giao dịch"); }} />
            )}

            {txs.length > 0 && (
              <div className="mt-3 border-t border-line pt-2">
                <div className="mb-1 text-xs font-medium text-ink-muted">Lịch sử giao dịch</div>
                <ul className="space-y-1 text-sm text-ink-muted">
                  {txs.map((t) => {
                    const val = Number(t.price ?? 0) * Number(t.qty ?? 0);
                    const isEditingTx = editingTxId === t.id;
                    return (
                      <li key={t.id}>
                        {isEditingTx ? (
                          <TxEditForm
                            tx={t}
                            onDone={() => { reload(); toast("Đã sửa giao dịch"); }}
                            onCancel={() => onToggle(item.id, "editingTxId", null)}
                          />
                        ) : (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="font-mono text-xs text-ink-subtle">
                              {new Date(t.date).toLocaleDateString("vi-VN")}
                            </span>
                            {/* Nhãn loại giao dịch nói đủ (Mua/Bán/Nhập vốn...);
                                KHÔNG tô màu xanh/đỏ để ám chỉ tốt-xấu. */}
                            <span className="min-w-[80px] break-words font-medium text-ink">
                              {TRANSACTION_TYPES[t.type] ?? t.type}
                            </span>
                            {t.qty && <span className="text-ink-muted">{formatQty(t.qty)}</span>}
                            {t.price && <span>@ {formatPrice(t.price)}</span>}
                            {val > 0 && <span className="font-medium">{FORMAT_VND.format(val)}</span>}
                            {val > 0 && <span className="text-xs text-ink-subtle">({formatCompact(val, item.currency, item.unit)})</span>}
                            {t.note && <span className="italic text-ink-subtle">“{t.note}”</span>}
                            <Button
                              variant="ghost"
                              size="sm"
                              className="ml-auto"
                              onClick={() => onToggle(item.id, "editingTxId", t.id)}
                            >
                              Sửa
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={async () => {
                                try {
                                  await api.deleteTransaction(t.id);
                                  reload();
                                  toast("Đã xóa giao dịch");
                                } catch (err) {
                                  onError(err instanceof Error ? err.message : String(err));
                                }
                              }}
                            >
                              Xóa
                            </Button>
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
        {items.length === 0 && (
          <li className="rounded-panel border border-dashed border-line-strong p-6 text-center text-sm text-ink-muted">
            Chưa có tài sản trong nhóm này. Thêm ở trên.
          </li>
        )}
      </ul>
    </Card>
  );
}
