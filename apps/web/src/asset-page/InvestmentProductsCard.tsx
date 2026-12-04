import { useEffect, useState } from "react";
import {
  INVESTMENT_PRODUCTS_DISCLAIMER,
  PRESET_ASSET_GROUPS,
  type InvestmentProduct,
  type InvestmentProductsResponse,
} from "@smart-invest/shared";
import { api } from "../api";
import { Button, Card, DataTable, Disclaimer, LoadState, Select, type DataTableColumn } from "../ui";
import { formatDateVi } from "./priceSource";

/**
 * si-assets-4 (D2) — khối "Sản phẩm đầu tư tham khảo" trên trang Tài sản.
 *
 * CHỈ dữ kiện lịch sử (lợi suất bình quân năm, kỳ, nguồn, biến động, sụt giảm tối đa).
 * Không xếp hạng, không lời khuyên, không màu tốt/xấu (màu trung tính cho mọi con số).
 * Disclaimer LUÔN hiển thị (kể cả khi đang tải / lỗi).
 */

const fmtPct = (n: number | null): string =>
  n === null ? "—" : `${n > 0 ? "+" : ""}${n.toLocaleString("vi-VN", { maximumFractionDigits: 2 })}%`;

const className = (code: string) => PRESET_ASSET_GROUPS.find((p) => p.classCode === code)?.name ?? code;

function columnsFor(onPick: (p: InvestmentProduct) => void): readonly DataTableColumn<InvestmentProduct>[] {
  return [
  {
    key: "name",
    header: "Sản phẩm",
    className: "w-64",
    render: (p) => (
      <>
        <div className="font-medium text-ink">{p.name}</div>
        <div className="text-xs text-ink-muted">{p.kind}</div>
      </>
    ),
  },
  {
    key: "avg",
    header: "Lợi suất bình quân năm",
    numeric: true,
    className: "w-56",
    render: (p) =>
      p.avgReturnPct === null ? (
        <>
          <div className="text-ink">Chưa có số liệu</div>
          <div className="max-w-56 text-xs font-normal text-ink-muted">{p.nullReason}</div>
        </>
      ) : (
        <>
          <div className="font-medium text-ink">{fmtPct(p.avgReturnPct)}/năm</div>
          <div className="text-xs font-normal text-ink-muted">{p.method}</div>
        </>
      ),
  },
  {
    key: "period",
    header: "Kỳ dữ liệu",
    className: "w-44",
    render: (p) =>
      p.period ? (
        <>
          <div>
            {formatDateVi(p.period.from)} → {formatDateVi(p.period.to)}
          </div>
          <div className="text-xs text-ink-muted">{p.source}</div>
        </>
      ) : (
        <span className="text-ink-muted">—</span>
      ),
  },
  {
    key: "vol",
    header: "Biến động năm",
    numeric: true,
    render: (p) => fmtPct(p.volatilityPct),
  },
  {
    key: "dd",
    header: "Sụt giảm tối đa",
    numeric: true,
    render: (p) => fmtPct(p.maxDrawdownPct),
  },
  {
    key: "liquidity",
    header: "Thanh khoản",
    className: "w-64",
    render: (p) => (
      <>
        <div>{p.liquidity}</div>
        <div className="text-xs text-ink-muted">{p.riskNote}</div>
      </>
    ),
  },
  {
    key: "add",
    header: "",
    render: (p) => (
      <Button variant="secondary" size="sm" onClick={() => onPick(p)} aria-label={`Thêm ${p.name} vào tài sản của tôi`}>
        Thêm vào tài sản của tôi
      </Button>
    ),
  },
  ];
}

export default function InvestmentProductsCard({ onPick }: { onPick: (p: InvestmentProduct) => void }) {
  const [data, setData] = useState<InvestmentProductsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    let cancelled = false;
    api
      .investmentProducts()
      .then((res) => !cancelled && setData(res))
      .catch((e: unknown) => !cancelled && setError(String(e)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const products = data?.products ?? [];
  const classCodes = [...new Set(products.map((p) => p.assetClassCode))];
  const rows = filter === "all" ? products : products.filter((p) => p.assetClassCode === filter);

  return (
    <Card className="p-4" data-testid="investment-products">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-subtle">Sản phẩm đầu tư tham khảo</h2>
      <p className="mt-1 text-xs text-ink-muted">
        Lợi suất bình quân năm tính từ dữ liệu lịch sử trong hệ thống — là kết quả quá khứ, không phải cam kết về tương lai.
      </p>
      <Disclaimer className="mt-2">{data?.disclaimer ?? INVESTMENT_PRODUCTS_DISCLAIMER}</Disclaimer>

      {/* Lỗi riêng của khối này KHÔNG dùng role=alert — thông báo lỗi chính của trang đã là alert. */}
      {error ? (
        <p className="mt-2 text-xs text-ink-muted" data-testid="products-error">
          Không tải được danh sách sản phẩm: {error}
        </p>
      ) : null}

      <LoadState loading={loading} loadingText="Đang tải sản phẩm tham khảo…">
        <div className="mt-3 flex items-center gap-2">
          <label htmlFor="products-filter" className="text-xs text-ink-muted">
            Lọc theo loại
          </label>
          <Select id="products-filter" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="products filter" className="w-auto">
            <option value="all">Tất cả ({products.length})</option>
            {classCodes.map((code) => (
              <option key={code} value={code}>
                {className(code)}
              </option>
            ))}
          </Select>
        </div>

        <DataTable
          className="mt-3"
          caption="Sản phẩm đầu tư tham khảo: lợi suất bình quân năm, kỳ dữ liệu, biến động, sụt giảm tối đa, thanh khoản"
          columns={columnsFor(onPick)}
          rows={rows}
          rowKey={(p) => p.id}
          empty="Chưa có sản phẩm tham khảo."
        />
      </LoadState>
    </Card>
  );
}
