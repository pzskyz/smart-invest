# research/data — dataset lịch sử phục vụ backtest GRI (B3-N04)

- **Ngày lấy**: 2026-10-29, ~04:11–04:25 ICT (giờ lấy ghi trên từng nguồn bên dưới).
- **Cột chuẩn**: `date,ticker,close[,open,high,low,volume]` — giá đóng cửa luôn ở cột 3; giá theo đơn vị gốc của nguồn (index = điểm, FX = VND/USD, vàng = USD/oz troy, VIX = điểm).
- **Người lấy**: baby3 — bằng lệnh `curl` công khai, không key, không credential, không API trả phí (AC3).

## Tệp

| File | Chuỗi | Phạm vi dữ liệu | Nguồn |
|---|---|---|---|
| `vix.csv` | VIX (chỉ số sợ hãi S&P 500) | 2023-01-03 → 2026-10-28 (961 phiên, ~3,8 năm) | Yahoo Finance chart `^VIX` |
| `usdvnd.csv` | Tỷ giá USD/VND (mid-market) | 2023-01-02 → 2026-10-28 (993 phiên, ~3,8 năm) | Yahoo Finance chart `USDVND=X` |
| `gold_gc.csv` | Vàng thế giới (hợp đồng tương lai COMEX) | 2023-01-03 → 2026-10-28 (962 phiên, ~3,8 năm) | Yahoo Finance chart `GC=F` |
| `vnindex.csv` | VN-Index | 2025-10-29 → 2026-10-28 (248 phiên, **~1 năm**) | CafeF history `Symbol=VNINDEX` |
| `vn30.csv` | VN30-Index | 2025-10-29 → 2026-10-28 (248 phiên, **~1 năm**) | CafeF history `Symbol=VN30INDEX` |

## Cách tái hiện (reviewer chạy được)

### Yahoo Finance (3 file đầu) — đã POC ở B3-N02

```bash
curl -A "Mozilla/5.0" "https://query1.finance.yahoo.com/v8/finance/chart/%5EVIX?range=5y&interval=1d"   # vix.csv
curl -A "Mozilla/5.0" "https://query1.finance.yahoo.com/v8/finance/chart/USDVND=X?range=5y&interval=1d" # usdvnd.csv
curl -A "Mozilla/5.0" "https://query1.finance.yahoo.com/v8/finance/chart/GC=F?range=5y&interval=1d"     # gold_gc.csv
```

JSON trả về `chart.result[0].timestamp` + `indicators.quote[0]` (open/high/low/close/volume). Đã lọc lấy `date ≥ 2023-01-01` và bỏ dòng null (phiên nghỉ). Ngày là ngày phiên theo UTC (chuẩn cho daily bar của Yahoo).

### CafeF (2 file cuối) — đã POC ở B3-N02, endpoint mới

```bash
curl -A "Mozilla/5.0" "https://cafef.vn/du-lieu/ajax/pagenew/datahistory/pricehistory.ashx?Symbol=VNINDEX&StartDate=01/01/2020&EndDate=29/10/2026&PageIndex=<1..9>&PageSize=30"   # vnindex.csv
curl -A "Mozilla/5.0" "https://cafef.vn/du-lieu/ajax/pagenew/datahistory/pricehistory.ashx?Symbol=VN30INDEX&StartDate=01/01/2020&EndDate=29/10/2026&PageIndex=<1..9>&PageSize=30" # vn30.csv
```

Lấy đủ 9 trang (`PageSize` bị server ghim tối đa 30 dòng/trang), gộp, khử trùng lặp theo ngày, đổi `Ngay` từ `dd/mm/yyyy` → `YYYY-MM-DD`. Cột `close` = `GiaDongCua`, `volume` = `KhoiLuongKhopLenh`. Endpoint này **không trả OHLC** cho chỉ số (chỉ close + volume) và **chỉ phục vụ ~248 phiên gần nhất** (chi tiết ở mục "Ticker lỗi").

## License / điều khoản nguồn

- Yahoo Finance + CafeF: dữ liệu qua **endpoint không chính thức** — chỉ dùng nội bộ cho backtest GRI, **không redistribute thương mại** (khớp rủi ro R-G3/R-G2 của B3-N02 và mục 8 plan: "dữ liệu giá phải dùng nguồn có quyền sử dụng"). Trước khi product dùng thật cần hợp đồng dữ liệu chính thức.
- USD/VND từ Yahoo là giá mid-market, không phải giá mua/bán ngân hàng (đã ghi ở R-G2).

## Ticker lỗi / giới hạn đã gặp (AC1 — ghi rõ lý do)

1. **VN-Index & VN30 chỉ lấy được ~1 năm**: endpoint CafeF mới ghim `PageSize` tối đa 30/trang và **chỉ trả ~248 phiên gần nhất** — TotalCount vẫn = 248 dù `StartDate=01/01/2020`. Đã nộp kèm phần lấy được (248 phiên × 2 chỉ số).
2. **Yahoo không có VN-Index**: thử `^VNINDEX`, `^VNI`, `VNINDEX.VN`, `VN30.VN` → tất cả 404 "No data found".
3. **Các nguồn khác đã thử và thất bại cho VN-Index**: VNDirect `finfo-api.vndirect.com.vn` + `dchart.vndirect.com.vn` (timeout/SPA HTML), SSI `iboard.ssi.com.vn/dchart/api/history` (SPA HTML dù thêm header), stooq (chặn bot bằng JS challenge), MarketWatch downloader (401 DataDome captcha).
4. **Ticker FX**: spec ghi `VND=X` nhưng ticker Yahoo hoạt động là `USDVND=X` (đã dùng file này); `VND=X` không trả dữ liệu.
5. VIX/KC theo ngày UTC có thể lệch 1 ngày so với ngày phiên VN — không ảnh hưởng backtest GRI (so theo ngày từng chuỗi độc lập).

## Kích thước (AC3)

Tổng thư mục **161 KB** (< 5MB); file lớn nhất `gold_gc.csv` 53 KB (< 1MB). Không API trả phí, không credential nào trong repo/log.

---
*baby3 — WP B3-N04, loại A, nhánh `fix/baby3-b3n04`, base develop `cae835f`.*
