import type { AssetClass, AssetGroup, AssetItemWithPrice, Transaction } from "../api";
import { api } from "../api";
import ItemRow from "./ItemRow";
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
}

/**
 * AssetGroupPanel — 1 nhóm tài sản: tiêu đề + danh sách tài sản.
 *
 * si-assets-1 (D1/D5): KHÔNG còn form thêm tài sản nằm sẵn trong nhóm (dùng
 * hộp thoại ở đầu trang) và KHÔNG còn nút xóa nhóm định sẵn. Nhóm cũ (classCode
 * null) vẫn xóa được như trước.
 */
export default function AssetGroupPanel({ group, classes, items, onToggle, reload, toast, onError, onAdd }: AssetGroupPanelProps) {
  const isPreset = group.classCode !== null && group.classCode !== undefined;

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
