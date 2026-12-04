import type { AssetClass } from "../api";
import { Card, LoadState } from "../ui";
import { FORMAT_VND, type ItemValuation } from "./calc";

/**
 * Danh sách tài sản gọn — mỗi tài sản 1 dòng: tên, loại, giá trị, giao dịch gần nhất.
 */
export default function AssetListCard({
  valuations,
  classes,
}: {
  valuations: ItemValuation[];
  classes: AssetClass[];
}) {
  return (
    <Card className="p-4">
      <h2 className="mb-3 text-lg font-semibold">Tài sản</h2>
      <LoadState empty={valuations.length === 0} emptyText="Chưa có tài sản nào.">
        <ul className="space-y-2 text-sm">
          {valuations.map(({ item, value, lastTx, autoValued }) => {
            const cls = classes.find((c) => c.id === item.classId);
            return (
              <li key={item.id} className="flex items-center justify-between rounded-control bg-raised px-3 py-2">
                <div>
                  <span className="font-medium">{item.name}</span>
                  <span className="ml-2 text-xs text-ink-muted">
                    {cls?.code ?? item.assetClassCode ?? "?"} · {item.currency}
                  </span>
                </div>
                <div className="text-right">
                  <div>{FORMAT_VND.format(value)}</div>
                  {lastTx && (
                    <div className="text-xs text-ink-subtle">
                      gần nhất: {lastTx.type}{" "}
                      {lastTx.price ? `@ ${Number(lastTx.price).toLocaleString("vi-VN")}` : ""}
                    </div>
                  )}
                  {!autoValued && <div className="text-xs text-caution">chưa định giá tự động</div>}
                </div>
              </li>
            );
          })}
        </ul>
      </LoadState>
    </Card>
  );
}
