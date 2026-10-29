# @smart-invest/backtest

Lõi Module E1 — chạy mô hình phân bổ tài sản trên dataset lịch sử, đo % lợi nhuận / % risk, so benchmark.

## Cài đặt

```bash
# Từ root monorepo
npm install
npm run build -w @smart-invest/shared
npm run test -w @smart-invest/backtest
```

## API

### `runBacktest(input, priceData)` → `BacktestReport`

```ts
import { loadCsvDir, runBacktest } from "@smart-invest/backtest";

const priceData = await loadCsvDir("/path/to/research/data", [
  "vix.csv", "gold_gc.csv",
]);

const report = runBacktest({
  assetMap: { vix: "VIX", gold: "GC=F" },
  allocations: [
    { assetClass: "vix", weight: 0.3 },
    { assetClass: "gold", weight: 0.7 },
  ],
  rebalance: { frequency: "quarterly" },
  fees: { rate: 0.0015 },           // 0.15% / lượt rebalance
  period: { startDate: "2023-01-03", endDate: "2025-10-28" },
  initialCapital: 1_000_000,         // VND
}, priceData);

console.log(report.cagr, report.volatility, report.maxDrawdown, report.sharpe);
```

### `runBenchmark(priceData, ticker, period, initialCapital)` → `EquityPoint[]`

Chạy buy-and-hold 1 ticker, trả equity curve để so sánh.

### `runWalkForward(input, priceData, windowLengthDays, stepDays)` → `WalkForwardResult`

Walk-forward: cửa sổ đánh giá chồng trượt. Ví dụ `windowLengthDays=252` (1 năm), `stepDays=126` (nửa năm chồng) → cửa sổ 1 năm, bước nửa năm chồng lượt.

## Công thức chỉ số

| Chỉ số | Công thức |
|--------|-----------|
| **CAGR** | `(V_cuối / V_đầu)^(1 / số_năm) - 1`, số_năm = số_ngày / 365.25 |
| **Volatility** | Độ lệch chuẩn daily returns × √252 (annualized) |
| **Max Drawdown** | `max((peak -谷) / peak)` trên equity curve |
| **Sharpe** | `(excess_return_daily / excess_std_daily) × √252`, excess = return - rf/252 |

## Giả định

- **Phí giao dịch**: 0.15% / lượt rebalance (cấu hình được qua `FeePolicy.rate`). Mặc định áp cho toàn bộ giá trị rebalance, không tách phí bid/ask.
- **Thuế**: KHÔNG tính thuế (chưa có mô hình thuế VN chính thức). Giả định 0%.
- **Risk-free rate**: 3%/năm (xấp xỉ lãi tiết kiệm SBV), hardcoded trong `engine.ts` — có thể tách ra cấu hình nếu cần.
- **Slippage**: KHÔNG tính; giá thực hiện = giá đóng cửa.
- **Tiền tệ**: VND (initialCapital theo VND).

## Hạn chế proxy (Q04)

VN-Index/VN30 **thật** không có nguồn công khai ≥3 năm (xem B3-N04/N05). Dataset dùng:
- FUESSV30.VN (ETF proxy cho VN30) — **KHÔNG phải chỉ số thật**, biến động có thể lệch.
- VIX, USD/VND, GC=F (vàng thế giới) — Yahoo Finance, daily OHLCV, ≈3.8 năm (2023-01→2026-10).
- DXY, Brent (BZ=F), WTI (CL=F) — Yahoo Finance, daily, ≈3.8 năm.
- CPI VN tháng + lãi suất SBV: **chưa có** (GSO DNS block, SBV WAF — xem README research/data/).

Kết quả backtest phụ thuộc chất lượng proxy; so sánh tương đối, KHÔNG dùng tuyệt đối cho quyết định đầu tư.

## Không lookahead

Quyết định tại ngày t chỉ dùng dữ liệu ≤ t:
- Rebalance tại t dùng giá đóng cửa t.
- Giá trị danh mục tại t tính từ shares đã nắm (mua ở t hoặc trước đó) × giá đóng t.
- Test `engine.test.ts` có test chứng minh: thay đổi giá sau t không ảnh hưởng kết quả period kết thúc tại t.

## Test

```bash
npm run test -w @smart-invest/backtest
```

- Fixtures rút gọn: 2 CSV (ASSET_A, ASSET_B) 29 ngày.
- Dữ liệu thật: đọc từ `research/data/` (KHÔNG commit dataset vào packages).
- Snapshot tái lập: chạy 2 lần → kết quả giống hệt.
- Lookahead: thay đổi giá tương lai → kết quả cũ không đổi.
- 60/40: CAGR dương, drawdown < 10%, Sharpe dương cho data tăng đều.
- Walk-forward: ≥2 cửa sổ chồng lượt, mỗi window có đầy đủ metrics.
