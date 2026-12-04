import { useCallback, useEffect, useState } from "react";
import { LEGACY_GROUP_NAME } from "@smart-invest/shared";
import { api, type AssetClass, type AssetGroup } from "./api";
import AssetGroupPanel, { type ItemToggle, type ItemWithTransactions } from "./asset-page/AssetGroupPanel";
import AddItemDialog from "./asset-page/AddItemDialog";
import InvestmentProductsCard from "./asset-page/InvestmentProductsCard";
import { fetchMarketByItem, type MarketByItem } from "./asset-page/market";
import { Button, LoadState, Notice, PageHeader } from "./ui";

// si-P0-idor: dữ liệu luôn là của user đăng nhập (server cũng ép theo token) — bỏ ô nhập UUID tay
// si-assets-1 (D1/D5): nhóm ĐỊNH SẴN theo loại tài sản (không tạo nhóm thủ công);
// tài sản thêm qua hộp thoại "Thêm tài sản" (không còn form nằm sẵn trong nhóm).
export default function App() {
  const [classes, setClasses] = useState<AssetClass[]>([]);
  const [groups, setGroups] = useState<AssetGroup[]>([]);
  const [items, setItems] = useState<Record<number, ItemWithTransactions[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ open: boolean; classCode?: string; prefill?: { name: string; symbol: string | null } }>({ open: false });
  // si-assets-2 (D4): tổng nhóm + tỷ trọng theo định giá thị trường quy đổi VND của API.
  const [market, setMarket] = useState<MarketByItem | null>(null);
  // Tăng sau mỗi lần ghi (thêm/sửa/xoá) để nạp lại định giá thị trường.
  const [version, setVersion] = useState(0);
  const bump = () => setVersion((v) => v + 1);
  // si-assets-3 (D3): kết quả làm mới giá — mọi thất bại đều hiện lý do, không im lặng.
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNote, setRefreshNote] = useState<{ ok: number; failed: Array<{ name: string; symbol: string | null; error: string }> } | null>(null);

  const refreshPrices = async () => {
    setRefreshing(true);
    try {
      const r = await api.refreshPrices();
      setRefreshNote({ ok: r.refreshed.length, failed: r.failed });
      bump();
    } catch (e: unknown) {
      setError(String(e));
    } finally {
      setRefreshing(false);
    }
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const loadClasses = useCallback(async () => {
    setClasses(await api.listAssetClasses());
  }, []);

  /** Tạo (idempotent) bộ nhóm định sẵn rồi lấy danh sách đã sắp thứ tự. */
  const loadGroups = useCallback(async () => {
    setGroups(await api.ensureAssetGroups());
  }, []);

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
    (async () => {
      try {
        await loadClasses();
        await loadGroups();
      } catch (e: unknown) {
        setError(String(e));
      } finally {
        setLoading(false);
      }
    })();
  }, [loadClasses, loadGroups]);

  useEffect(() => {
    groups.forEach((g) => {
      loadItems(g.id).catch((e: unknown) => setError(String(e)));
    });
  }, [groups, loadItems]);

  useEffect(() => {
    let cancelled = false;
    fetchMarketByItem().then((m) => {
      if (!cancelled) setMarket(m);
    });
    return () => {
      cancelled = true;
    };
  }, [version]);

  /** Bật/tắt trạng thái UI của 1 tài sản trong 1 nhóm (không gọi API). */
  const toggle = (groupId: number, itemId: number, field: ItemToggle, value: number | boolean | null) => {
    setItems((prev) => ({
      ...prev,
      [groupId]: (prev[groupId] ?? []).map((it) =>
        it.item.id === itemId ? { ...it, [field]: value } : it,
      ),
    }));
  };

  const presetGroups = groups.filter((g) => g.classCode);
  const legacyGroups = groups.filter((g) => !g.classCode);

  const renderGroup = (group: AssetGroup) => (
    <AssetGroupPanel
      key={group.id}
      group={group}
      classes={classes}
      items={items[group.id] ?? []}
      onToggle={(itemId, field, value) => toggle(group.id, itemId, field, value)}
      reload={() => {
        void loadItems(group.id);
        bump();
      }}
      toast={showToast}
      onError={setError}
      market={market}
      onAdd={group.classCode ? () => setDialog({ open: true, classCode: group.classCode ?? undefined }) : undefined}
    />
  );

  return (
    <main className="min-h-screen bg-canvas px-4 py-8 text-ink">
      {toast ? (
        <div role="status" className="fixed right-4 top-4 z-40 rounded-panel border border-line bg-panel px-4 py-2 text-sm shadow-lg">
          {toast}
        </div>
      ) : null}
      <div className="mx-auto mb-6 max-w-4xl">
        <PageHeader
          title="Quản lý tài sản — Module A"
          description="Tài sản được xếp vào nhóm định sẵn theo loại. Dữ liệu của tài khoản đang đăng nhập."
          actions={
            <>
              <Button variant="secondary" onClick={() => void refreshPrices()} disabled={refreshing} data-testid="refresh-prices">
                {refreshing ? "Đang lấy giá…" : "↻ Làm mới giá"}
              </Button>
              <Button variant="primary" onClick={() => setDialog({ open: true })}>
                Thêm tài sản
              </Button>
            </>
          }
        />
        {error ? (
          <Notice tone="caution" role="alert" className="mt-2" title="Lỗi:">
            {error}
          </Notice>
        ) : null}
        {refreshNote ? (
          <Notice
            tone={refreshNote.failed.length > 0 ? "caution" : "info"}
            role={refreshNote.failed.length > 0 ? "alert" : "note"}
            className="mt-2"
            data-testid="refresh-note"
          >
            Đã cập nhật giá {refreshNote.ok} khoản.
            {refreshNote.failed.length > 0
              ? ` Chưa cập nhật được: ${refreshNote.failed.map((f) => `${f.name}${f.symbol ? ` (${f.symbol})` : ""} — ${f.error}`).join("; ")}`
              : ""}
          </Notice>
        ) : null}
      </div>

      <section className="mx-auto max-w-4xl space-y-4">
        <LoadState loading={loading} loadingText="Đang tải nhóm tài sản…">
          {presetGroups.map(renderGroup)}
          {legacyGroups.length > 0 ? (
            <div className="space-y-4 pt-2">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-subtle">{LEGACY_GROUP_NAME}</h2>
              <p className="text-xs text-ink-subtle">
                Nhóm tự tạo trước đây — dữ liệu giữ nguyên. Tài sản mới sẽ vào nhóm định sẵn theo loại.
              </p>
              {legacyGroups.map(renderGroup)}
            </div>
          ) : null}
        </LoadState>

        {/* si-assets-4 (D2): sản phẩm tham khảo + lợi suất bình quân (dữ kiện lịch sử, không lời khuyên) */}
        <InvestmentProductsCard
          onPick={(p) => setDialog({ open: true, classCode: p.prefill.assetClassCode, prefill: { name: p.prefill.name, symbol: p.prefill.symbol } })}
        />
      </section>

      <AddItemDialog
        open={dialog.open}
        classes={classes}
        initialClassCode={dialog.classCode}
        prefill={dialog.prefill}
        onClose={() => setDialog({ open: false })}
        onCreated={() => {
          void loadGroups();
          bump();
          showToast("Đã thêm tài sản");
        }}
      />
    </main>
  );
}
