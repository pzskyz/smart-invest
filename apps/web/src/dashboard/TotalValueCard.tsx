// Thẻ "Tổng giá trị" của trang Tổng quan: giá trị ước tính (định giá thị trường) + vốn đã bỏ vào,
// căn cứ, cảnh báo giá cũ, làm mới giá, phân rã tiền tệ (tách từ Dashboard.tsx).
import { useState } from "react";
import { API_BASE_URL, http } from "../api";
import { Button, Card, Disclaimer } from "../ui";
import { FORMAT_NUM, FORMAT_VND } from "./calc";
import type { MarketValuationSummary, PortfolioSummary } from "./types";

export default function TotalValueCard({
  summary,
  totalValue,
  anyAutoValued,
  onMarket,
}: {
  summary: PortfolioSummary | null;
  /** Tổng tính tại chỗ từ giao dịch — chỉ dùng khi API summary lỗi */
  totalValue: number;
  anyAutoValued: boolean;
  onMarket: (market: MarketValuationSummary) => void;
}) {
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNote, setRefreshNote] = useState<string | null>(null);
  return (
    <Card className="p-6">
      <p className="text-sm text-ink-muted">
        {summary?.market ? "Giá trị ước tính (quy đổi VND)" : "Tổng giá trị tài sản (quy đổi VND)"}
      </p>
      <p className="mt-1 text-4xl font-bold text-ink" data-testid="total-value">
        {summary?.market
          ? FORMAT_VND.format(summary.market.totalVND)
          : summary
            ? FORMAT_VND.format(summary.totalVND)
            : FORMAT_VND.format(totalValue)}
      </p>
      {summary?.market && (
        <div className="mt-2 space-y-1 text-xs text-ink-muted" data-testid="market-valuation">
          <p>
            Vốn đã bỏ vào:{" "}
            <span className="font-medium text-ink">{FORMAT_VND.format(summary.market.netInvestedVND)}</span>
            {" · "}Chênh lệch so với vốn:{" "}
            <span className="font-medium text-ink" data-testid="market-diff">
              {summary.market.diffVND >= 0 ? "+" : "−"}
              {FORMAT_VND.format(Math.abs(summary.market.diffVND))}
            </span>
          </p>
          <p data-testid="market-basis">
            Căn cứ: {summary.market.byBasis.price_snapshot.count} khoản theo giá thị trường đã lưu ·{" "}
            {summary.market.byBasis.revaluation.count} khoản theo lần định giá lại ·{" "}
            {summary.market.byBasis.net_invested.count} khoản theo vốn (chưa có giá)
          </p>
          {summary.market.staleCount > 0 && (
            <p className="text-caution" data-testid="market-stale">
              ⚠️ {summary.market.staleCount} khoản có giá/định giá đã cũ — bấm "Làm mới giá" hoặc định giá lại.
            </p>
          )}
          <p className="text-ink-subtle">* {summary.market.label}</p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-1"
            disabled={refreshing}
            data-testid="refresh-prices"
            onClick={async () => {
              setRefreshing(true);
              setRefreshNote(null);
              try {
                const r = await http<{ refreshed: Array<{ symbol: string | null }>; failed: Array<{ symbol: string | null; name?: string; error: string }>; market?: MarketValuationSummary }>(
                  `${API_BASE_URL}/api/portfolio/refresh-prices`,
                  { method: "POST", body: JSON.stringify({}) },
                );
                if (r.market) onMarket(r.market);
                setRefreshNote(
                  `Đã cập nhật ${r.refreshed.length} khoản` +
                    // si-assets-3 (D3): nêu rõ lý do từng khoản chưa lấy được (không chỉ liệt kê mã).
                    (r.failed.length > 0
                      ? ` · chưa lấy được: ${r.failed.map((f) => `${f.name ?? f.symbol ?? "khoản"}${f.symbol && f.name ? ` (${f.symbol})` : ""} — ${f.error}`).join("; ")}`
                      : ""),
                );
              } catch (err) {
                setRefreshNote(err instanceof Error ? err.message : String(err));
              } finally {
                setRefreshing(false);
              }
            }}
          >
            {refreshing ? "Đang lấy giá…" : "↻ Làm mới giá"}
          </Button>
          {refreshNote && <p data-testid="refresh-note">{refreshNote}</p>}
        </div>
      )}
      {summary ? (
        <p className="mt-2 text-xs text-ink-subtle" data-testid="total-basis">
          * {summary.meta?.valuationBasisLabel ?? "Theo vốn đã bỏ vào (giá vốn ròng), chưa theo giá thị trường."} Không
          gồm định giá lại hay giá thị trường.
        </p>
      ) : (
        <p className="mt-2 text-xs text-ink-subtle">
          * Giá trị tính từ giao dịch (buy/sell/revaluation);{" "}
          {anyAutoValued
            ? "một số tài sản đã định giá tự động qua price snapshot."
            : "chưa có tài sản nào định giá tự động qua price snapshot."}
        </p>
      )}
      {summary && summary.warnings && summary.warnings.length > 0 && (
        <p className="mt-2 text-xs text-caution" data-testid="currency-warnings">
          ⚠️ {summary.warnings.length} khoản có tiền tệ ngoài danh sách hỗ trợ (VND/USD/SJC) — tạm suy theo loại tài sản:{" "}
          {summary.warnings.map((w) => w.itemName).join(", ")}.
        </p>
      )}
      {summary && summary.byCurrency.length > 0 && (
        <div className="mt-3 space-y-1 text-xs text-ink-muted" data-testid="currency-breakdown">
          {summary.byCurrency.map((c) => (
            <div key={c.currency}>
              {c.currency}: {c.currency === "VND" ? FORMAT_VND.format(c.amount) : FORMAT_NUM.format(c.amount) + " " + c.currency}
              {c.rate !== undefined && ` × ${c.rate} VND/USD`}
              {c.amountVND !== undefined && ` = ${FORMAT_VND.format(c.amountVND)}`}
            </div>
          ))}
        </div>
      )}
      {summary && summary.unpriced.length > 0 && (
        <Disclaimer className="mt-2" data-testid="unpriced-warning">
          {summary.unpriced.length} tài sản currency chưa có tỷ giá — KHÔNG vào tổng.
        </Disclaimer>
      )}
    </Card>
  );
}
