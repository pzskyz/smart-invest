import { valueItem } from "@smart-invest/shared";
import type { AssetClass, AssetGroup, AssetItemWithPrice, Transaction } from "../api";
import { api } from "../api";
import ItemRow from "./ItemRow";
import type { MarketByItem } from "./market";
import { formatMoney } from "./ValuePreview";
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
  /** Mở hộp thoại "Thêm tài sản" với loại của nhóm này (chỉ nhóm định sẵn). */
  onAdd?: () => void;
  /**
   * Định giá thị trường quy đổi VND theo khoản (GET /api/portfolio/summary). Có thì tổng nhóm
   * và tỷ trọng tính theo VND; chưa tải được thì tạm tính theo tiền tệ gốc nếu nhóm chỉ có 1 loại tiền.
   */
  market?: MarketByItem | null;
}

/**
 * AssetGroupPanel — 1 nhóm tài sản: tiêu đề + danh sách tài sản.
 *
 * si-assets-1 (D1/D5): KHÔNG còn form thêm tài sản nằm sẵn trong nhóm (dùng
 * hộp thoại ở đầu trang) và KHÔNG còn nút xóa nhóm định sẵn. Nhóm cũ (classCode
 * null) vẫn xóa được như trước.
 */
export default function AssetGroupPanel({ group, classes, items, onToggle, reload, toast, onError, onAdd, market }: AssetGroupPanelProps) {
  const isPreset = group.classCode !== null && group.classCode !== undefined;

  // si-assets-2 (D4): tổng nhóm + tỷ trọng. Giá trị từng khoản = valueItem (cùng nguồn với API).
  const valued = items.map(({ item, txs }) => ({ item, v: valueItem({ txs, snapshotPrice: item.latestPrice }) }));
  const sum = (pick: (x: (typeof valued)[number]) => number | null) =>
    valued.reduce((acc, x) => acc + (pick(x) ?? 0), 0);
  const totalVND = market ? sum((x) => market.get(x.item.id)?.valueVND ?? null) : null;
  const investedVND = market ? sum((x) => market.get(x.item.id)?.netInvestedVND ?? null) : null;
  const currency = valued[0]?.item.currency;
  const singleCurrency = valued.every((x) => x.item.currency === currency);
  const totalNative = !market && singleCurrency ? sum((x) => x.v.value) : null;
  const investedNative = !market && singleCurrency ? sum((x) => x.v.netInvested) : null;
  const weightOf = (id: number): number | null => {
    if (market) {
      const valueVND = market.get(id)?.valueVND;
      return totalVND && totalVND > 0 && valueVND !== null && valueVND !== undefined ? (valueVND / totalVND) * 100 : null;
    }
    if (totalNative && totalNative > 0) {
      const row = valued.find((x) => x.item.id === id);
      return row ? (row.v.value / totalNative) * 100 : null;
    }
    return null;
  };

  return (
    <Card className="p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">
          {group.name}
          <span className="ml-2 text-xs font-normal text-ink-muted">{items.length} tài sản</span>
        </h3>
        {!isPreset && (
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
        )}
      </div>

      {items.length > 0 && (totalVND !== null || totalNative !== null) ? (
        <p className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted" data-testid={`group-total-${group.id}`}>
          <span>
            Tổng giá trị:{" "}
            <span className="font-semibold text-ink">
              {totalVND !== null ? formatMoney(totalVND, "VND") : formatMoney(totalNative ?? 0, currency ?? "VND")}
            </span>
            {totalVND === null && <span className="text-xs text-ink-subtle"> (theo tiền tệ gốc)</span>}
          </span>
          <span>
            Vốn đã bỏ vào:{" "}
            <span className="font-medium text-ink">
              {investedVND !== null ? formatMoney(investedVND, "VND") : formatMoney(investedNative ?? 0, currency ?? "VND")}
            </span>
          </span>
        </p>
      ) : null}

      {items.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-panel border border-dashed border-line-strong px-4 py-3 text-sm text-ink-muted">
          <span>Chưa có tài sản trong nhóm này.</span>
          {onAdd ? (
            <Button variant="secondary" size="sm" onClick={onAdd}>
              Thêm vào nhóm này
            </Button>
          ) : null}
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map(({ item, txs, showTxForm, editing, editingTxId }) => (
            <ItemRow
              key={item.id}
              item={item}
              txs={txs}
              classes={classes}
              showTxForm={showTxForm}
              editing={editing}
              editingTxId={editingTxId}
              weightPct={weightOf(item.id)}
              onToggle={(field, value) => onToggle(item.id, field, value)}
              reload={reload}
              toast={toast}
              onError={onError}
            />
          ))}
        </ul>
      )}
    </Card>
  );
}
