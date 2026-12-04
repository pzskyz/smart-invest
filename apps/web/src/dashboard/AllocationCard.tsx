import { DataTable, LoadState } from "../ui";
import { FORMAT_VND } from "./calc";
import type { AllocationRow } from "./useDashboardData";

/**
 * Phân bổ theo loại tài sản — bảng dùng chung `DataTable` (cuộn ngang
 * trong khung riêng, cột số căn phải + tabular-nums).
 */
export default function AllocationCard({ allocation }: { allocation: AllocationRow[] }) {
  return (
    <div>
      <h2 className="mb-3 text-lg font-semibold">Phân bổ theo loại tài sản</h2>
      <LoadState empty={allocation.length === 0} emptyText="Chưa có tài sản. Thêm tài sản ở trang Assets.">
        <DataTable
          caption="Phân bổ theo loại tài sản"
          rowKey={(row) => String(row.class.id)}
          rows={allocation}
          columns={[
            { key: "name", header: "Loại", render: (r) => r.class.name },
            { key: "value", header: "Giá trị", numeric: true, render: (r) => FORMAT_VND.format(r.value) },
            { key: "pct", header: "%", numeric: true, render: (r) => `${r.pct.toFixed(1)}%` },
            {
              key: "bar",
              header: "Phân bổ",
              render: (r) => (
                <div className="h-2 w-full overflow-hidden rounded bg-raised">
                  <div className="h-2 rounded bg-accent-strong" style={{ width: `${r.pct}%` }} />
                </div>
              ),
            },
          ]}
        />
      </LoadState>
    </div>
  );
}
