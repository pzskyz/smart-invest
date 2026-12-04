import { useCallback, useEffect, useState } from "react";
import { api, type AssetClass, type AssetGroup } from "./api";
import AssetGroupPanel, { type ItemToggle, type ItemWithTransactions } from "./asset-page/AssetGroupPanel";
import { Button, Card, Field, Input, PageHeader } from "./ui";

// si-P0-idor: dữ liệu luôn là của user đăng nhập (server cũng ép theo token) — bỏ ô nhập UUID tay
export default function App({ userId }: { userId: string }) {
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

  /** Bật/tắt trạng thái UI của 1 tài sản trong 1 nhóm (không gọi API). */
  const toggle = (groupId: number, itemId: number, field: ItemToggle, value: number | boolean | null) => {
    setItems((prev) => ({
      ...prev,
      [groupId]: (prev[groupId] ?? []).map((it) =>
        it.item.id === itemId ? { ...it, [field]: value } : it,
      ),
    }));
  };

  return (
    <main className="min-h-screen bg-canvas px-4 py-8 text-ink">
      {toast ? (
        <div className="fixed right-4 top-4 z-50 rounded-panel border border-line bg-panel px-4 py-2 text-sm shadow-lg">
          {toast}
        </div>
      ) : null}
      <div className="mx-auto mb-6 max-w-4xl">
        <PageHeader
          title="Quản lý tài sản — Module A"
          description="Dữ liệu tài sản của tài khoản đang đăng nhập."
        />
        {error ? (
          <p className="mt-2 rounded-control border border-caution-line bg-caution-panel px-3 py-1 text-caution">
            Lỗi: {error}
          </p>
        ) : null}
      </div>

      <section className="mx-auto max-w-4xl space-y-6">
        <Card className="p-4">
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
            <Field label="Tên nhóm" htmlFor="new-group-name">
              <Input
                id="new-group-name"
                className="w-64"
                placeholder="Tên nhóm (vd: Danh mục CK)"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                aria-label="tên nhóm"
              />
            </Field>
            <Button variant="primary" className="mt-2" type="submit">
              Thêm nhóm
            </Button>
          </form>
        </Card>

        {groups.map((group) => (
          <AssetGroupPanel
            key={group.id}
            group={group}
            classes={classes}
            items={items[group.id] ?? []}
            onToggle={(itemId, field, value) => toggle(group.id, itemId, field, value)}
            reload={() => {
              void loadItems(group.id);
            }}
            toast={showToast}
            onError={setError}
          />
        ))}
      </section>
    </main>
  );
}
