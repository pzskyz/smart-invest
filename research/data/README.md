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
| `vnindex.csv` | VN-Index | 2020-01-02 → 2025-10-29 (1454 phiên, **5 năm**) | FireAnt `restv2.fireant.vn` (B3-N08b) |
| `vn30.csv` | VN30-Index | 2020-01-02 → 2025-10-29 (1454 phiên, **5 năm**) | FireAnt `restv2.fireant.vn` (B3-N08b) |
| `events_geopolitical.csv` | Timeline sự kiện kinh tế-địa chính trị (6 cột: date,event,category,region,impact_hint,source) | 2020-01-03 → 2025-10-15 (38 sự kiện, **5 năm**) | Wikipedia + CafeF + SBV (R14-WP) |

## Cách tái hiện (reviewer chạy được)

### Yahoo Finance (3 file đầu) — đã POC ở B3-N02

```bash
curl -A "Mozilla/5.0" "https://query1.finance.yahoo.com/v8/finance/chart/%5EVIX?range=5y&interval=1d"   # vix.csv
curl -A "Mozilla/5.0" "https://query1.finance.yahoo.com/v8/finance/chart/USDVND=X?range=5y&interval=1d" # usdvnd.csv
curl -A "Mozilla/5.0" "https://query1.finance.yahoo.com/v8/finance/chart/GC=F?range=5y&interval=1d"     # gold_gc.csv
```

JSON trả về `chart.result[0].timestamp` + `indicators.quote[0]` (open/high/low/close/volume). Đã lọc lấy `date ≥ 2023-01-01` và bỏ dòng null (phiên nghỉ). Ngày là ngày phiên theo UTC (chuẩn cho daily bar của Yahoo).

### CafeF (vnindex.csv + vn30.csv — BAN ĐẦU, đã thay bằng FireAnt B3-N08b) — đã POC ở B3-N02

> **Cập nhật B3-N08b**: `vnindex.csv` và `vn30.csv` đã được thay bằng dữ liệu 5 năm từ FireAnt (xem phần B3-N08b bên dưới). File proxy ETF `vn30-etf-proxy.csv` giữ làm fallback.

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

---

# Cập nhật B3-N05 — săn nguồn VN-Index/VN30 ≥3 năm (2026-10-29, ~05:51–06:10 ICT)

## Kết quả: **KHÔNG tìm được nguồn công khai nào cho index VN thật ≥3 năm** (AC2 → bảng thử + đề xuất bên dưới). Đã bổ sung kèm **1 file proxy VN30 đủ 3,28 năm dày** để BA quyết.

## Bảng thử (nguồn × kết quả — tất cả đã gọi thật, không key, không credential)

| # | Nguồn | Lệnh/gọi | Kết quả | Ghi chú |
|---|---|---|---|---|
| 1 | Yahoo `^VNINDEX`, `^VN30`, `^VNI`, `VNINDEX.VN`, `VN30.VN` | curl chart API | ✗ 404 "No data found" | Yahoo **không có** index VN |
| 2 | Yahoo symbol-search `VN30`, `VN-Index` | curl | ✗ chỉ ra ETF/ETN, không index | ETF VN30 có: E1VFVN30.VN, FUESSV30.VN |
| 3 | VNDirect `finfo-api` (host cũ) | curl 25s ×2 lượt | ✗ timeout | Host chết/treo từ B3-N04 |
| 4 | VNDirect `api-finfo.vndirect.com.vn` (host mới, tìm ra lần này) | curl | ⚠️ API sống, dữ liệu OHLC **cổ phiếu thật** (VCB close 55.8 ngày 20/10) nhưng `stock_prices` **không chứa index** (VNINDEX/VN30/HNXINDEX đều 0 dòng); `/v4/indices` không tồn tại | Tham số `sort=-date` gây ES exception — phải bỏ sort |
| 5 | SSI `iboard.ssi.com.vn/dchart/api/history` | curl | ✗ trả HTML SPA | — |
| 6 | SSI `iboard-query.ssi.com.vn` — soi bundle web tìm được `STOCK_QUERY_ENDPOINT` + route: `/charts/history`, `/stock/history`, `/stock/prices-est`… | curl | `/charts/history` → `ERR_SQ_0001 Request not found`; `/stock/history` (mọi biến thể symbol VNINDEX/VN30INDEX/VCB, resolution D/1D/1, from/to giây/ms/ngày-chuỗi) → `SUCCESS` nhưng **`data:null`**; `/stock/prices-est` → `ERR_SQ_0000` | Route server có thật nhưng không trả data không auth — cần bắt request thật từ trình duyệt (F12) mới thấy format gọi đúng |
| 7 | CafeF history (endpoint B3-N04) | curl 9 trang × 2 chỉ số | ⚠️ chỉ ~248 phiên gần nhất | Đã ghim, không mở rộng được |
| 8 | stooq `^vnindex` | curl | ✗ JS challenge (chống bot) | — |
| 9 | MarketWatch downloader `index/vni` | curl | ✗ 401 DataDome captcha | — |
| 10 | DNSE `api.dnse.com.vn/chart-api/v2/...` | curl | ✗ 404 (đoán path) | Cần bắt request thật từ app DNSE |
| 11 | TCBS `api.tcbs.com.vn` | curl | ✗ Connection reset | Host chặn ngoài |
| 12 | FireAnt `api.fireant.vn` | curl | ⚠️ server sống, route sai; API chính thức **cần JWT từ tài khoản** | Đăng ký free → **cần Manager duyệt** (AC3) |
| 13 | investing.com api search | curl | ✗ Connection reset | — |

## File bổ sung: `vn30-etf-proxy.csv` (PROXY — không phải index)

- **Nguồn**: Yahoo chart `FUESSV30.VN` (SSIAM VN30 ETF, HOSE) — gọi thật thành công 2026-10-29 ~06:05 ICT, HTTP 200.
- **Phạm vi**: 2023-07-17 → 2026-10-28, **808 phiên, dày đầy đủ (không lỗ), ~3,28 năm** — cột chuẩn `date,ticker,close,open,high,low,volume`, ticker = `FUESSV30`.
- **Đây là ETF theo dõi VN30, KHÔNG phải VN30-Index**: giá ETF = NAV × lệch giá thị trường, có thể sai khác index vài % điểm một số phiên. Chỉ dùng làm **proxy backtest** nếu BA chấp nhận, không dùng làm dữ liệu sản phẩm.
- Phụ: `E1VFVN30.VN` (DCVFM VN30 ETF) cũng hoạt động, sâu hơn (từ 2021-10) nhưng **thưa** trước 2025 (chỉ 724/1.240 phiên có giá) — không nộp file, chỉ ghi nhận.

## Đề xuất cho BA/Cô cô (chọn 1 hoặc kết hợp)

1. **MVP backtest**: dùng `vn30-etf-proxy.csv` (3,28 năm dày) làm proxy VN30 + ghi rõ hạn chế; VN-Index giữ 1 năm từ CafeF. Chi phí 0, làm được ngay.
2. **Duyệt đăng ký key free**: FireAnt API (tài khoản fireant.vn free) hoặc Alpha Vantage — có key là lấy được index thật ≥3 năm; AC3 chờ Manager ghi ĐƯỢC rồi worker mới tạo tài khoản.
3. **Hợp đồng dữ liệu** (CafeF/FireAnt/SSI) nếu cần index thật chính thức cho sản phẩm — thuộc R-G3.
4. **Tích lũy dần**: cron hằng ngày nối 248 phiên mới từ CafeF — sau ~2 năm là đủ sâu, chi phí 0.

## Kích thước sau cập nhật

Tổng thư mục ~209 KB (< 5MB); `vn30-etf-proxy.csv` 47 KB (< 1MB). Không API trả phí, không credential nào trong repo/log (AC3).

---
*baby3 — WP B3-N05, loại A, nhánh `fix/baby3-b3n05`, base develop `79d1bb2`.*

---

# Cập nhật B3-N06 — dataset vĩ mô tần suất cao (2026-10-29, ~07:20–07:35 ICT)

## File bổ sung (3 chuỗi Yahoo, daily, ≥3 năm — 2/3 thuộc nhóm dầu + DXY trong AC1 của R09)

| File | Chuỗi | Phạm vi | Nguồn (gọi thật 2026-10-29 ~07:21 ICT, HTTP 200) |
|---|---|---|---|
| `dxy.csv` | DXY (chỉ số USD) | 2023-01-03 → 2026-10-29, 961 phiên | Yahoo `DX-Y.NYB`, 5y daily, lọc ≥2023-01-01 |
| `brent_bz.csv` | Dầu Brent | 2023-01-03 → 2026-10-29, 962 phiên | Yahoo `BZ=F` |
| `wti_cl.csv` | Dầu WTI | 2023-01-03 → 2026-10-29, 961 phiên | Yahoo `CL=F` |

Số liệu kiểm chứng nhanh: DXY 104.52, Brent 82.1, WTI 76.93 ngày 2023-01-03 — đúng mặt bằng lịch sử. Lệnh tái hiện: `curl -A "Mozilla/5.0" "https://query1.finance.yahoo.com/v8/finance/chart/<TICKER-URL-ENCODED>?range=5y&interval=1d"` (giống B3-N04).

## Bảng thử cho 2 chuỗi còn lại của R09 (CPI VN tháng + lãi suất SBV) — CHƯA CÓ nguồn công khai truy cập được từ mạng này

| Nguồn | Lệnh/gọi | Kết quả |
|---|---|---|
| GSO `data.gso.gov.vn` + `www.gso.gov.vn` | curl | ✗ **DNS không phân giải** từ mạng hiện tại — GSO unreachable (không phải trang chặn, là mạng) |
| OECD SDMX `DSD_PRICES@DF_PRICES_ALL` key `VN.M.N.CPI.IX._T.N.` | curl (sửa format `csv` thường) | ✗ `NoRecordsFound` — OECD MEI không phủ Việt Nam |
| IMF SDMX mới `api.imf.org/external/sdmx/2.1/data/IFS/...` | curl | ✗ `No such dataflow found` — IFS chưa đăng ký trên gateway này (flow key cần agency/version khác; cần tra dataflow list) |
| FRED `VNXCPIALLAINMEI` (CPI VN **tháng**, nguồn OECD/IMF) | curl | ✗ fred.stlouisfed.org không truy cập được từ mạng này (đã chốt ở B3-N04) — **tồn tại thật**, chỉ cần chạy từ network khác |
| SBV `sbv.gov.vn/TinTucDuLieu/LaiSuat` | curl | ✗ **WAF chặn** ("Request Rejected", support ID 4409962095893045818) |
| World Bank API (CPI VN) | curl (đã POC B3-N04) | ⚠️ chỉ hàng năm — không đạt tần suất R09 yêu cầu |

## Đề xuất cho BA/Cô cô (để hoàn thiện CPI tháng + lãi suất SBV)

1. **FRED monthly VN CPI** (`VNXCPIALLAINMEI`, tháng, ≥3 năm) chạy từ một network khác (máy cá nhân/VPN) — không key, không phí; worker có thể nối CSV nếu Sếp/Cô cô chạy lệnh hộ 1 lần.
2. **GSO** từ môi trường phân giải được DNS — nếu GSO có file tải được thì worker parse và nộp (R09 đã ghi sẵn giả định này).
3. **Lãi suất SBV**: dữ liệu dạng bậc thang (đổi vài lần/năm) — phương án: OCR/parse từ trang SBV qua trình duyệt thật, hoặc dùng IFS policy rate khi tìm đúng flow IMF, hoặc ghi tay series từ thông cáo SBV (≤10 giá trị/3 năm, audit được bằng thông cáo).

## Kích thước sau cập nhật

Tổng thư mục **355 KB** (< 5MB); file mới lớn nhất 46 KB (< 1MB). Không API trả phí, không credential (AC3).

---
*baby3 — WP B3-N06, loại A, nhánh `fix/baby3-b3n06`, base develop `2eb7548`.*

---
# Cập nhật B3-N07b — thử investing.com cho VN-Index/VN30 ≥3 năm (2026-10-29, ~11:10–11:20 ICT)

## Kết quả: investing.com **KHÔNG cung cấp ≥3 năm dữ liệu miễn phí** cho VN-Index/VN30. Giữ proxy ETF.

## Bảng thử investing.com

| # | Cách thử | Kết quả | Ghi chú |
|---|---|---|---|
| 1 | WebFetch `vn.investing.com/indices/vn` | ✗ 403 Forbidden | Cloudflare chặn automated fetch |
| 2 | WebFetch `www.investing.com/indices/vn-index-chart` | ✗ 403 | Cloudflare |
| 3 | WebFetch `api.investing.com/api/financials/chart` | ✗ 403 | Cloudflare |
| 4 | curl 14+ biến thể UA/header/cookie/subdomain | ✗ 403 (tất cả) | Cloudflare Bot Management challenge — cần browser thật |
| 5 | Browser-IAB `vn.investing.com/indices/vn-index` | ✗ 404 Không Tìm Thấy Trang | Trang VN-Index không tồn tại |
| 6 | Browser-IAB `vn.investing.com/indices/vn-index-historical-data` | ✗ 404 | Trang historical VN-Index không tồn tại |
| 7 | Browser-IAB `vn.investing.com/indices/vn-30-historical-data` | ✅ trang load, bảng lịch sử **23 dòng** (29/09–29/10/2026 = **1 tháng**) | Date range hiển thị "29/09/2026 - 29/10/2026", **không có nút chuyển trang/tải mở rộng** |
| 8 | URL param `?date_from=01/01/2023&date_to=10/29/2026` | ⚠️ không ăn — vẫn 23 dòng 1 tháng | Query param bị bỏ qua |
| 9 | Endpoint nội bộ `HistoricalPriceAjax?curr_id=41064` (VN30) | ✗ 404 (trả trang HTML đầy đủ, không JSON) | Endpoint cũ đã đổi |
| 10 | Tìm endpoint trong inline scripts | ✗ không tìm thấy `historical_prices` / `HistoricalPriceAjax` / `api/historical` | Next.js SPA, data load qua API route nội bộ |
| 11 | Nút "Tải xuống" trên trang | ⚠️ là generic text, **không phải link/button** — cần InvestingPro (trả phí) | AC3: KHÔNG đăng ký trả phí |

## Phát hiện chính

- **VN-Index không có trang riêng** trên investing.com VN — chỉ có VN30/VN100/HNX30.
- **VN30 historical-data** có bảng HTML parse được (cột Ngày/Lần cuối/Mở/Cao/Thấp/KL/%Thay đổi) nhưng **chỉ 1 tháng ~23 phiên**.
- **Nút "Tải xuống"** không phải link/button — có thể là tính năng InvestingPro (trả phí), không khả dụng cho user free.
- **Cloudflare Bot Management** chặn hoàn toàn lệnh curl/WebFetch — chỉ browser thật (IAB) vượt qua, nhưng dữ liệu free bị giới hạn 1 tháng.
- **Điều khoản sử dụng investing.com**: "Bạn không được phép sử dụng, lưu trữ, sao chép, hiển thị, sửa đổi, truyền hay phân phối dữ liệu có trên trang web này và chưa nhận được sự cho phép rõ ràng bằng văn bản của Fusion Media và/hoặc nhà cung cấp." → **ngay cả nếu lấy đủ, không được dùng cho sản phẩm**, chỉ backtest nội bộ.

## Kết luận

- investing.com **không khả thi** làm nguồn dữ liệu ≥3 năm cho VN-Index/VN30 bằng truy cập free.
- **Giữ proxy ETF** `vn30-etf-proxy.csv` (FUESSV30.VN, 808 phiên, 3,28 năm) làm dataset backtest chính.
- Nếu cần index thật ≥3 năm: cần đăng ký InvestingPro (trả phí — phải hỏi sếp) hoặc hợp đồng dữ liệu.

---
*baby3 — WP B3-N07b, loại A, nhánh `fix/baby3-b3n07b`, base develop `3cc9b28`.*

---

## B3-N08b — FireAnt API: VN-Index + VN30 5 năm (thay CafeF + proxy ETF)

- **Ngày lấy**: 2026-10-29 ~15:23 ICT.
- **Nguồn**: FireAnt web API `restv2.fireant.vn` — endpoint `GET /symbols/{SYMBOL}/historical-quotes?startDate={YYYY-MM-DD}&endDate={YYYY-MM-DD}&limit={N}`.
- **Auth**: Bearer JWT token lấy từ `GET https://fireant.vn/api/auth/session` (NextAuth session endpoint, field `accessToken`). Token do IdentityServer `accounts.fireant.vn` phát hành, `client_id: fireant.web`, hết hạn ~2036 (long-lived access token). Token KHÔNG commit vào repo — script đọc từ `process.env.FIREANT_TOKEN`.
- **Tài khoản**: sếp cấp (phi pham, phiphamit@gmail.com) — tài khoản free FireAnt, không trả phí.
- **File thay thế**:
  - `vnindex.csv`: 1454 phiên, 2020-01-02 → 2025-10-29 (91KB) — thay file cũ 248 phiên từ CafeF.
  - `vn30.csv`: 1454 phiên, 2020-01-02 → 2025-10-29 (87KB) — thay proxy ETF `vn30-etf-proxy.csv` (FUESSV30.VN) làm dataset chính cho backtest.
- **Cột**: `date,ticker,close,open,high,low,volume` — mapping field FireAnt: `priceClose→close`, `priceOpen→open`, `priceHigh→high`, `priceLow→low`, `totalVolume→volume`. Sắp xếp cũ → mới (giống B3-N04 format).
- **Tham số**: `startDate=2020-01-01`, `endDate=2025-10-29`, `limit=1500`. Theo chỉ đạo sếp 2026-10-29: "3-5 năm đã quá đủ — lấy quá khứ dự đoán tương lai mà không kèm sự kiện kinh tế chính trị xung quanh thì đâu có giá trị gì".

### Cách tái hiện

```bash
# 1. Lấy token: mở browser đã đăng nhập fireant.vn → truy cập https://fireant.vn/api/auth/session
#    → copy field "accessToken" từ JSON response
# 2. Chạy script:
FIREANT_TOKEN=<token> npx tsx scripts/fetch-fireant.ts
# 3. Script tự gọi cả VNINDEX + VN30, parse JSON → CSV vào research/data/
```

Script: `scripts/fetch-fireant.ts` — đọc token từ `process.env.FIREANT_TOKEN`, gọi API, parse mảng JSON phẳng → CSV. Nếu thiếu token → in hướng dẫn rồi thoát (exit 1). KHÔNG hardcode token.

### Lưu ý token

- Token JWT FireAnt hết hạn ~2036 (long-lived) nhưng **NextAuth session** (cookie đăng nhập browser) hết hạn theo `expires` field (hiện ~2026-11-28). Khi session hết hạn → cần đăng nhập lại fireant.vn → lấy token mới. Script đọc token từ env mỗi lần chạy nên không vấn đề.
- **KHÔNG commit `.env`** (đã có trong `.gitignore` từ B3-N02).

### Điều khoản sử dụng FireAnt

- FireAnt là nền tảng chứng khoán Việt Nam; dữ liệu lịch sử chỉ số phục vụ **chỉ đọc** qua API web. Dùng cho **backtest nội bộ** — không redistribute, không tích hợp vào sản phẩm cho user khi chưa có hợp đồng dữ liệu chính thức (Q04(3) — vẫn cần sếp).
- KHÔNG sử dụng automated scraping quy mô lớn; chỉ gọi theo nhu cầu backtest.

### HẠN CHẾ QUAN TRỌNG — giá trần trống không có ngữ cảnh (chỉ đạo sếp)

> "Lấy quá khứ dự đoán tương lai mà không kèm sự kiện kinh tế chính trị xung quanh thì đâu có giá trị gì."

Data giá VN-Index/VN30 trong file CSV này **chỉ là giá đóng cửa + OHLC + volume** — không chứa ngữ cảnh vĩ mô/địa chính trị đi kèm. Mọi backtest / Monte Carlo / mô phỏng dùng data này **phải gắn bối cảnh**:

1. **Vĩ mô đã có** (B3-N06): DXY (`dxy.csv`), dầu WTI (`wti_cl.csv`) / Brent (`brent_bz.csv`) — cùng khoảng thời gian.
2. **Module D deep-dive**: phân tích sự kiện kinh tế chính trị ảnh hưởng thị trường VN.
3. **GDELT/RSS sự kiện** — đang phát triển (trụ Tâm lý GRI, sentiment).
4. **Rủi ro địa chính trị**: chiến tranh thương mại Mỹ–Trung, căng thẳng Biển Đông, chính sách SBV — cần ghi chú khi diễn giải kết quả backtest.

**Backtest GRI KHÔNG được chạy "trần" trên giá alone** — phải pivot theo sự kiện vĩ mô/địa chính trị hoặc ít nhất ghi rõ hạn chế trong kết luận.

---
*baby3 — WP B3-N08b, loại A, nhánh `fix/baby3-b3n08b`, base develop `bbc7cf0`.*

---

## File bổ sung (7/8 chuỗi Yahoo, daily, 5 năm 2020-01-01 → 2026-10-28/29) — B2-N09

| File | Chuỗi | Ticker | Phạm vi | Số phiên | Nguồn |
|---|---|---|---|---|---|
| `sp500.csv` | S&P 500 | `^GSPC` | 2020-01-02 → 2026-10-28 | 1715 | Yahoo chart API |
| `dow_jones.csv` | Dow Jones | `^DJI` | 2020-01-02 → 2026-10-28 | 1715 | Yahoo chart API |
| `nasdaq.csv` | Nasdaq Composite | `^IXIC` | 2020-01-02 → 2026-10-28 | 1715 | Yahoo chart API |
| `treasury_10y.csv` | US Treasury 10Y yield | `^TNX` | 2020-01-02 → 2026-10-28 | 1715 | Yahoo chart API |
| `t_bill_13w.csv` | US T-bill 13-week yield | `^IRX` | 2020-01-02 → 2026-10-28 | 1715 | Yahoo chart API |
| `copper_hg.csv` | Copper futures | `HG=F` | 2020-01-02 → 2026-10-29 | 1719 | Yahoo chart API |
| `btc_usd.csv` | Bitcoin | `BTC-USD` | 2020-01-01 → 2026-10-29 | 2494 | Yahoo chart API |

Cột chuẩn `date,ticker,close,open,high,low,volume`. CPI Mỹ (FRED) BLOCKED → nộp 7/8 theo mệnh đề ngoại lệ AC1. Xem chi tiết bảng thử + đề xuất trong git log commit B2-N09.

Tổng thư mục sau cập nhật: VN-Index + VN30 (FireAnt) + 8 VN (B3-N04) + 7 Mỹ/crypto (B2-N09) = 17 chuỗi. ~1.5MB tổng.

---
*baby2 — WP B2-N09, loại A, nhánh `fix/baby2-b2n09`, base develop `bbc7cf0`.*

---

## R14-WP — Timeline sự kiện kinh tế-địa chính trị 5 năm (2020–2025)

- **Ngày tạo**: 2026-10-29 ~15:52 ICT.
- **Nguồn R14**: Q06 — sếp chỉ đạo: "nếu lấy được dữ liệu 3-5 năm mà kèm với các sự kiện địa chính trị, kinh tế thế giới để đánh giá bộ dữ liệu tác động thì còn có chút hiệu quả đáng tin — nếu không nó chỉ là thiên hướng lệch lạc thôi".
- **File**: `events_geopolitical.csv` — 38 sự kiện, 8.6KB.
- **Cột**: `date,event,category,region,impact_hint,source` — mỗi sự kiện có ngày (YYYY-MM-DD), tên ngắn tiếng Việt, loại, khu vực (US/Vietnam/Global/Europe/Middle East/China), gợi ý tác động lên thị trường VN, và link nguồn.

### Phân loại (category)

| Category | Số lượng | Mô tả |
|---|---|---|
| `market_crash` | 12 | Sụp đổ thị trường, đáy chu kỳ, burst bong bóng |
| `monetary` | 12 | Quyết định lãi suất Fed, SBV, QE/QT, pivot |
| `geopolitical` | 7 | Chiến tranh, xung đột, thuế quan, căng thẳng thương mại |
| `pandemic` | 3 | COVID-19 các giai đoạn |
| `policy` | 2 | Gói kích thích tài khóa Mỹ |
| `election` | 2 | Bầu cử Tổng thống Mỹ 2020, 2024 |

### Khu vực (region)

| Region | Số lượng | Mô tả |
|---|---|---|
| `US` | 19 | Fed, chính sách Mỹ, bầu cử, ngân hàng |
| `Global` | 8 | COVID, dầu, crypto, thuế quan toàn cầu |
| `Vietnam` | 6 | VN-Index mốc, SBV lãi suất |
| `Middle East` | 2 | Soleimani, Israel-Hamas |
| `Europe` | 2 | Nga-Ukraine, Credit Suisse |
| `China` | 1 | Evergrande |

### Nguồn + cách tái hiện

Sự kiện được biên soạn thủ công từ các nguồn công khai:
- **Wikipedia** (en): các bài về COVID-19 pandemic, 2020 stock market crash, 2022 stock market decline, Recession of 2020, Fed rate decisions, Russian invasion of Ukraine, SVB/Credit Suisse collapse, Israel-Hamas war, US presidential elections, Trump tariffs.
- **CafeF** (`cafef.vn/du-lieu`): mốc VN-Index (đáy COVID, vượt 1.000, đáy 2022, vượt 1.250).
- **SBV** (`sbv.gov.vn`): quyết định lãi suất điều hành.

Reviewer tái hiện: mở từng link trong cột `source` — mỗi sự kiện có link trực tiếp đến bài Wikipedia/CafeF/SBV mô tả sự kiện đó. Không có API tự động thu; đây là dataset lịch sử biên soạn thủ công Phase 0 (R14 spec mục "Giả định & câu hỏi mở").

### Hạn chế

- **Không phân tích nhân quả định lượng**: `impact_hint` chỉ là gợi ý tác động tiềm năng (1 câu), không đo "sự kiện X gây sập bao nhiêu %". R14 spec non-goal rõ: "không đo sự kiện X gây sập bao nhiêu %".
- **Thiên祝福 chọn lọc**: 38 sự kiện được chọn theo tầm ảnh hưởng lên thị trường VN — có thể bỏ sót. Sau này (Phase >0): tự động thu NLP từ GDELT/RSS.
- **Một số ngày là ngày gần đúng**: sự kiện đa ngày (VD Evergrande 2021-08→09) được gắn ngày biểu tượng/đỉnh điểm.
- **Source link cho sự kiện 2025**: các bài Wikipedia "2025 in economics" có thể chưa đầy đủ — ngày sự kiện được kiểm chứng chéo với CafeF/báo VN.

### Mục đích sử dụng — gắn bối cảnh cho backtest GRI

Dataset này đi kèm `vnindex.csv` + `vn30.csv` (FireAnt 5 năm) để:
1. **Model Lab (R10 AC5)**: hiển thị sự kiện trên đồ thị backtest → user thấy bối cảnh mà số liệu trải qua.
2. **Trụ Địa chính trị GRI** (Q03 mục 2): neo dữ liệu sự kiện vào trọng số rủi ro.
3. **Không chạy backtest "trần"**: chỉ đạo sếp — giá alone không có giá trị nếu thiếu bối cảnh.

---
*baby3 — WP R14-WP, loại A, nhánh `fix/baby3-r14wp`, base develop `64c2008`.*

---
# Cập nhật R17a — data trụ Tâm lý GRI (2026-10-30, ~14:45 ICT)

## File mới: `sentiment_headlines.csv` — 1197 headlines (≥1000 ✓ AC1)

- **Nguồn RSS công khai** (gọi thật 2026-10-30 ~14:40–14:45 ICT, HTTP 200): Vietnamnet `tai-chinh` (1000 tin, 2026-06-26 → 2026-10-31), VnExpress `kinh-doanh` (60) + `tin-moi-nhat` (45), Tuổi Trẻ `chung-khoan` (50) + `kinh-doanh` (50). Dedupe theo link → 1197 dòng duy nhất.
- **Cột**: `date,channel,source,headline,link` (mới nhất lên đầu). KHÔNG LLM scoring — thu raw, R17b scoring khi sếp duyệt chi phí (Q04).
- **Mệnh đề ngoại lệ depth**: RSS chỉ giữ tin gần nhất (Vietnamnet tài chính sâu nhất ~4 tháng; VnExpress/Tuổi Trẻ chỉ 1–10 ngày). **KHÔNG đạt 2 năm** — đề xuất backfill Phase sau: (a) archive.org Wayback snapshots RSS/sitemap, (b) VnExpress sitemap theo ngày (đã probe — child sitemap redirect 302 về homepage từ curl/node, cần trình duyệt thật), (c) gom dần bằng cron daily.
- **CafeF RSS đã chết**: probe 5 biến thể `cafef.vn/rss/*.rss` ngày 2026-10-30 → tất cả HTTP 404 (HTML trang lỗi). Không dùng được nguồn chính spec chỉ định → thay bằng 4 nguồn trên.

## File mới: `foreign_flow.csv` — CHỈ HEADER (mệnh đề ngoại lệ AC1)

**KHÔNG tìm được nguồn lịch sử khối ngoại công khai truy cập được từ môi trường này.** Bảng thử (tất cả gọi thật 2026-10-30 ~14:20–14:40 ICT):

| # | Nguồn | Kết quả | Ghi chú |
|---|---|---|---|
| 1 | CafeF bangGia `banggia.cafef.vn/stockhandler.ashx?center=1&index=false` | ✅ HTTP 200, 400 ticker | **REALTIME snapshot** — field `tb`/`ts` (khối ngoại?) toàn 0 lúc 14:45; KHÔNG có history |
| 2 | VietStock `finance.vietstock.vn/data/foreigntrade` | ✗ 404 (SPA HTML) | Endpoint cũ đã chết |
| 3 | FireAnt `restv2.fireant.vn/symbols/{s}/foreign-trades` | ✗ 404 | Path không tồn tại; `/api/auth/session` không còn trả token anonymous (khác B3-N08b) |
| 4 | SSI `iboard-query.ssi.com.vn/stock/foreign?exchange=HOSE` | ⚠️ SUCCESS nhưng `data:null` | Cần bắt request thật từ trình duyệt (giữ nguyên kết luận B3-N05) |
| 5 | CafeF `s.cafef.vn/Ajax/PageNew/DataHistory/NNbuySell.ashx` | ✗ 404 | Endpoint history khối ngoại đã gỡ |
| 6 | CafeF `api.cafef.vn/market/foreign` | ✗ fetch failed (DNS/connect) | Host không truy cập được |
| 7 | HSX `hsx.vn/Modules/Rpt/ForeignTrading` | ⚠️ SPA HTML | Cần render browser + parse |

## Đề xuất cho BA/Cô cô (hoàn thiện foreign_flow)

1. **Cron daily accretion** (chi phí 0, khuyến nghị): chạy `npx tsx scripts/fetch-sentiment.ts` hằng ngày sau phiên (15:15) — script có sẵn logic snapshot; nếu field `tb`/`ts` đúng là khối ngoại thì tự nối dòng mới vào CSV. Sau ~400 ngày là đủ AC1.
2. **FireAnt foreign endpoint**: nếu Sếp duyệt tài khoản FireAnt (key free) — kiểm tra Swagger restv2.fireant.vn có route foreign-trades (tên đúng có thể khác); token đọc từ env, KHÔNG commit (pattern B3-N08b).
3. **SSI/VietStock**: cần trình duyệt thật bắt request (F12) tìm đúng endpoint + header — thuộc Phase sau hoặc交给 worker có browser tool.
4. **Đơn vị tb/ts chưa kiểm chứng**: cần đối chiếu số trên trang CafeF một phiên có giao dịch khối ngoại lớn (VD: FPT/VCB) trước khi tin là VND/lot.

## Kích thước sau cập nhật

`sentiment_headlines.csv` 264 KB (< 1MB); tổng thư mục ~1.9 MB (< 5MB). Không LLM, không credential, không API trả phí (AC2/AC3).

---
*baby2 — WP R17a, loại A, nhánh `fix/baby2-r17a`, base develop `ab2b3df`.*

---
# Cập nhật B2-N12 — khai thác nguồn public free (2026-10-31, ~21:15–21:35 ICT)

## File mới: crypto_*.csv — CoinGecko free (mục B)

- **Nguồn**: `GET https://api.coingecko.com/api/v3/coins/{id}/market_chart?vs_currency=usd&days={max|365}&interval=daily` — không key.
- **Cột**: `date,ticker,close,open,high,low,volume` — **open/high/low = 0** (market_chart chỉ trả price + total_volumes; close = giá USD cuối ngày UTC, volume = USD volume 24h).
- **Kết quả** (gọi thật): đủ **8/8 coin** (BTC, ETH, USDT, BNB, SOL, XRP, ADA, DOGE) × **366 điểm 365 ngày** (2025-11-01 → 2026-10-31).
- **Hạn chế free tier**: (1) `days=max` trả **401** (cần key demo/paid — đã thử, ghi nhận); mỗi coin lấy được 365 ngày qua `days=365`; (2) rate limit market_chart rất gắt — script nghỉ 20–30s/coin, chuỗi 8 coin cần ~2 lượt chạy (4 coin/lượt) vì 429 giữa chừng; (3) 5 năm đầy đủ phải có key demo hoặc loop per-day nhiều phiên. 8 coin × 365 phiên đủ cho backtest demo 1 năm.
- **Script**: `scripts/fetch-coingecko-history.ts` (map 8 coin BTC/ETH/USDT/BNB/SOL/XRP/ADA/DOGE).

## File mới: cpi_usa.csv + cpi_vietnam.csv — World Bank annual (mục C)

- **Nguồn**: `GET https://api.worldbank.org/v2/country/{USA|VNM}/indicator/FP.CPI.TOTL.ZG?format=json` — không key.
- **Cột**: `date,ticker,close` — close = CPI inflation %YoY hàng năm; ticker `CPI_USA` / `CPI_VNM`.
- **Kết quả**: cpi_usa 65 điểm (1960→2024), cpi_vietnam 30 điểm (1996→2025).
- **Hạn chế**: **annual — thay FRED monthly bị block** (B2-N09 nộp 7/8, giờ đủ 8/8 ở tần suất năm). Đủ cho bối cảnh vĩ mô backtest, KHÔNG đủ cho timing hàng tháng. Khi cần monthly: FRED từ network khác (đề xuất B2-N09 mục 1 vẫn đứng).
- **Script**: `scripts/fetch-worldbank-cpi.ts`.

## File ghi đè (gia hạn 5 năm đầy đủ): usdvnd.csv + gold_gc.csv + vix.csv (mục D)

- **Nguồn**: Yahoo chart period1=2020-01-01 period2=2026-11-01 (kỹ thuật B2-N09) — không key.
- **Kết quả** (gọi thật 2026-10-31): usdvnd 1778 phiên (2020-01-01→2026-10-30, USDVND=X); gold_gc 1720 phiên (2020-01-02→2026-10-30, GC=F USD/oz); vix 1719 phiên (2020-01-02→2026-10-30, ^VIX).
- **Khác B3-N04**: bản cũ dùng range=5y chỉ thấy ~2023-01 trở đi; bản mới đủ **6 năm+** 2020→2026 — trụ Macro GRI (R16) dùng được cho cả giai đoạn COVID.
- **Script**: `scripts/fetch-yahoo-extra.ts`.

## Mục A (API, không sinh CSV): CafeF full-board cache

`fetchQuoteMultiSource` giờ load TOÀN BỘ board HOSE (400 ticker) + HNX (~307) 1 lần, cache in-memory TTL 60s — quote mọi ticker VN (kể cả ticker lạ user nhập) với ≤2 request/phút tới CafeF bất kể số user/quote. FireAnt vẫn ưu tiên khi có FIREANT_TOKEN; CoinGecko vẫn fallback crypto. Test: 3 ticker liên tiếp → CafeF chỉ bị gọi 1 lần (2 center). Smoke thật: ≥3 ticker ngẫu nhiên HOSE/HNX.

---
*baby2 — WP B2-N12, loại A, nhánh `fix/baby2-b2n12`, base develop `7ba379a`.*

---

## gri_daily.csv — GRI hằng ngày (B3-N12)

- **Cột**: `date,gri,market_component,macro_component` — GRI phiên mới nhất
  tính từ dataset `research/data/` (engine 3-trụ MVP 43,75/31,25/25 — B2-N10;
  Tâm lý/Địa chính trị = 0 theo mệnh đề R16; credit trụ chưa data → nền 50×25/100).
- **Cách sinh**: `npx tsx scripts/gri-daily.ts` — idempotent (chạy lại cùng
  ngày → thay dòng cũ, không nhân đôi).
- **Tiêu thụ**: `GET /api/gri/current` (cache 5 phút, CONTRACT cố định
  `{gri, ts, source, threshold: 26}`; chưa có → `{gri: null, ts: null}`)
  — B2-N14 Dashboard + Goal Planner auto-fill phụ thuộc.
- **Ngưỡng cảnh báo**: 26/51/76 (R16 — backtest 2020-2025, không đảm bảo
  tương lai).

---
*baby3 — WP B3-N12, loại A, nhánh `fix/baby3-b3n12`, base develop `cb57107`.*

## GRI hằng ngày — TỰ ĐỘNG HOÁ (B3-N15, đã kích hoạt; B3-N17 refresh dataset)

**B3-N17 (F1, sửa P0 GRI stale)**: wrapper giờ chạy **fetch giá TRƯỚC khi
chấm** — CafeF (`fetch-sentiment.ts`: bangGia + khối ngoại + RSS) → CoinGecko
(`fetch-coingecko-history.ts`: crypto) → Yahoo (`fetch-yahoo-extra.ts`:
VND/vàng/VIX) → FireAnt (`fetch-fireant.ts`: VN-Index/VN30 — CHỈ chạy khi env
`FIREANT_TOKEN` đã set; không token → WARN skip). Mỗi bước độc lập: 1 nguồn
FAIL (timeout 120s hoặc lỗi) chỉ log WARN, các nguồn còn lại vẫn chạy, chấm
GRI vẫn diễn ra với data có sẵn. CoinGecko rate-limit có thể ngắt giữa chừng —
file per-coin đã ghi giữ nguyên, lần chạy sau tiếp tục. Log tổng kết
`fetch tổng kết: OK=n FAIL=n` cuối mỗi lượt.

**Để GRI fresh hằng ngày (đóng P0 triệt để)**

**B3-N19 — GRI Alert Telegram (opt-in)**: sau khi ghi CSV, wrapper chạy
`gri-alert-telegram.ts` — GRI vượt 76 / vượt 51 / Δ≥10 điểm so phiên trước →
gửi tin Telegram (chat từ env). KHÔNG set env → skip im lặng (không fail
pipeline). Idempotent qua `/tmp/gri-alert-last.json` (cùng ngày + lý do đã gửi
→ không gửi lại). Wording bắt buộc có disclaimer không tư vấn.

Tạo bot + env cho Sếp (3 bước):
1. Nhắn @BotFather trong Telegram: `/newbot` → đặt tên → nhận
   `TELEGRAM_BOT_TOKEN` (format `123456:ABC-...`).
2. Nhắn bot 1 tin bất kỳ rồi mở
   `https://api.telegram.org/bot<TOKEN>/getUpdates` → lấy
   `TELEGRAM_CHAT_ID` (field `chat.id`).
3. Set 2 biến vào launchd env (plist EnvironmentVariables) hoặc `.env` —
   KHÔNG commit. Test chạy tay: `npx tsx scripts/gri-alert-telegram.ts`.: VN-Index (dataset reference
của GRI) chỉ refresh được qua FireAnt — Sếp thêm dòng env vào plist khi kích
hoạt: `<key>EnvironmentVariables</key><dict><key>FIREANT_TOKEN</key>
<string><token></string></dict>` (token lấy như B3-N08b — KHÔNG commit).

Mọi thứ đã sẵn sàng trong repo: wrapper + file cấu hình launchd. **Chưa kích
hoạt gì trên hệ thống** — làm theo 3 bước dưới đây là SẾP quyết định bật.

**Cảnh báo**: chỉ chạy trên máy dev nội bộ (nơi có dataset `research/data/`).
KHÔNG bật trên server public — dataset + engine là tài sản nội bộ backtest.

### 3 bước kích hoạt (macOS launchd)

1. **Kiểm tra chạy tay trước** (không đụng hệ thống):
   ```bash
   bash scripts/gri-daily-wrapper.sh
   cat /tmp/gri-daily-$(date +%Y%m%d).log
   ```
   Log phải hiện `exit: 0` và `gri_daily.csv` giữ đúng 1 dòng mỗi ngày
   (idempotent — chạy lại cùng ngày không nhân đôi).

2. **Nạp vào launchd** (chỉ khi bước 1 OK):
   ```bash
   cp scripts/gri-daily.launchd.plist ~/Library/LaunchAgents/
   launchctl load ~/Library/LaunchAgents/vn.smartinvest.gri-daily.plist
   launchctl list | grep gri-daily   # kiểm tra đã đăng ký
   ```
   Lịch chạy trong plist: 16:30 giờ máy hằng ngày (sau đóng cửa phiên HOSE).
   Nếu repo không ở `/Users/phipham/workspace/smart-invest` — sửa path trong
   plist trước khi copy.

3. **Kiểm tra + gỡ nếu cần**:
   ```bash
   tail /tmp/gri-daily-launchd.log          # log stdout/stderr của launchd
   launchctl unload ~/Library/LaunchAgents/vn.smartinvest.gri-daily.plist  # gỡ
   ```

### Phương án thay thế: crontab (1 dòng tương đương)

```
30 16 * * * /bin/bash /Users/phipham/workspace/smart-invest/scripts/gri-daily-wrapper.sh
```

(crontab -e thêm dòng trên; wrapper tự lo PATH node/nvm + build lần đầu +
log `/tmp/gri-daily-YYYYMMDD.log` ghi đè theo ngày.)

---

## GRI hằng ngày — refresh dataset TRƯỚC chấm (B3-N17, sửa P0 GRI stale)

Wrapper `scripts/gri-daily-wrapper.sh` chạy **4 nguồn fetch giá độc lập
TRƯỚC bước chấm GRI** — 1 nguồn fail (timeout 120s hoặc lỗi) chỉ log WARN,
2 nguồn còn lại vẫn chạy, GRI vẫn chấm với data có sẵn (không treo cron):

1. `fetch-sentiment.ts` — CafeF: khối ngoại HOSE + RSS headlines (R17a)
2. `fetch-coingecko-history.ts` — 8 crypto (B2-N11; rate limit → fail per-coin bình thường)
3. `fetch-yahoo-extra.ts` — USD/VND, vàng GC=F, VIX (B2-N12)
4. `fetch-fireant.ts` — **VN-Index + VN30** (nguồn DUY NHẤT có index VN lịch
   sử — B3-N08b). END_DATE động = hôm nay, LIMIT 3000. Cần env
   `FIREANT_TOKEN` (token KHÔNG commit — sếp set trong launchd plist khi
   kích hoạt; thiếu token → WARN skip, GRI chấm với dataset cũ hơn).

Kết quả chạy tay 06/11 (AC2): vnindex/vn30 **1708 phiên → 2026-11-06**,
GRI phiên **2026-11-06 = 60.49** (thay vì 10-28 stale 49.82).

## GRI hằng ngày — tự động hoá (B3-N15, MẪU — KHÔNG kích hoạt tự động)

File cấu hình chỉ nằm trong repo — **kích hoạt do SẾP quyết**:

1. `scripts/gri-daily-wrapper.sh` — wrapper chạy tay: `bash scripts/gri-daily-wrapper.sh`
   (log `/tmp/gri-daily-YYYYMMDD.log` ghi đè theo ngày; gri-daily idempotent
   nên chạy nhiều lần/ngày không nhân đôi dòng CSV).
2. `scripts/gri-daily.launchd.plist` — cấu hình mẫu launchd: label
   `vn.smartinvest.gri-daily`, chạy 16:30 giờ local (ICT nếu máy ở VN) sau
   đóng cửa phiên HOSE.

**3 bước kích hoạt (sếp duyệt rồi mới chạy):**

```bash
# 1. Kiểm wrapper chạy tay OK trước:
bash scripts/gri-daily-wrapper.sh && cat /tmp/gri-daily-$(date +%Y%m%d).log

# 2. Copy plist vào LaunchAgents + load:
cp scripts/gri-daily.launchd.plist ~/Library/LaunchAgents/vn.smartinvest.gri-daily.plist
launchctl load ~/Library/LaunchAgents/vn.smartinvest.gri-daily.plist

# 3. Kiểm đã lên lịch:
launchctl list | grep gri-daily
```

**Crontab tương đương** (nếu thích cron hơn launchd):

```
30 16 * * 1-5 cd /Users/phipham/workspace/smart-invest && bash scripts/gri-daily-wrapper.sh
```

**CẢNH BÁO**: chỉ chạy trên **máy dev nội bộ** — KHÔNG server public
(dataset giá dùng nội bộ backtest — xem mục FireAnt về điều khoản).

---
*baby3 — WP B3-N15, loại A, nhánh `fix/baby3-b3n15`, base develop `28401ea`.*

## sentiment_scored.csv — chấm sentiment lexicon FREE (B3-N20, R17b)

- **Nguồn**: chấm `sentiment_headlines.csv` (R17a) bằng lexicon rule-based
  tiếng Việt tài chính — `packages/backtest/src/sentiment-lexicon.ts`
  (`scoreHeadline`), KHÔNG gọi LLM, KHÔNG chi tiền (sếp trao quyền tự quyết
  08/11 — phương án free thay R17b-LLM).
- **Cột**: `date,channel,source,headline,link,sentiment` — sentiment 0–1
  (0.5 trung tính; <0.5 nghiêng tiêu cực; >0.5 nghiêng tích cực).
- **Kết quả**: 1208 headlines chấm xong (đầy đủ, không skip).
- **Cách tái hiện**: `npx tsx scripts/sentiment-score.ts`.
- **HẠN CHẾ (ghi rõ)**: rule-based — độ chính xác chỉ mức **tham khảo**,
  KHÔNG thay LLM; dùng cho trụ Tâm lý GRI thô (điểm TB theo ngày).
  Nâng cấp LLM khi sếp duyệt chi phí (backlog R17b-LLM). Lexicon 181 từ
  (77 tăng + 104 giảm) + negation (không/chưa/... trước ≤30 ký tự đảo dấu) +
  intensifier (rất/cực/quá/... ×1.3) + word-boundary tiếng Việt (tránh "khó"
  khớp trong "khóa").

---
*baby3 — WP B3-N20, loại A, nhánh `fix/baby3-b3n20`, base develop `3487a17`.*

---

## sentiment_scored.csv — R17b chấm sentiment FREE (B3-N20)

- **Cột**: `date,channel,source,headline,link,sentiment` — sentiment 0–1
  (0.5 trung tính; <0.5 tiêu cực; >0.5 tích cực) chấm bằng **lexicon rule-based
  VN** (`packages/backtest/src/sentiment-lexicon.ts` — ~165 từ/phrase tăng/giảm
  + negation đảo dấu + intensifier ×1.3). KHÔNG LLM, KHÔNG chi tiền.
- **Cách tái hiện**: `npx tsx scripts/sentiment-score.ts` (đọc
  sentiment_headlines.csv R17a → ghi file này; chạy lại ghi đè idempotent).
- **HẠN CHẾ (đọc kỹ)**: rule-based — độ chính xác chỉ mức **tham khảo**,
  KHÔNG thay LLM; dùng cho trụ Tâm lý GRI **thô**; lexicon không bắt được
  ngữ cảnh phức tạp (irony, số liệu, quan hệ từ xa). Nâng cấp LLM khi sếp
  duyệt chi phí (backlog R17b-LLM).
- **Số liệu**: 1208 headlines chấm (snapshot 2026-11-07).

---
*baby3 — WP B3-N20, loại A, nhánh `fix/baby3-b3n20`, base develop `3487a17`.*

## sentiment_component trong gri_daily.csv (B3-N23, R17b-GRI G1-lite)

- **Bổ sung cột `sentiment_component`** (append cuối — backward compatible,
  file cũ 4 cột đọc không vỡ): component trụ Tâm lý 0–1 cho ngày phiên —
  trung bình score tin NGÀY PHIÊN từ `sentiment_scored.csv` (B3-N20); không
  có tin ngày đó → ffill ngày gần nhất **≤7 ngày**; không có gì → 0 graceful.
- **Weight trong composite GRI = 0** (plan v0.6 giữ nguyên) — cột chỉ GHI
  để lưu data cho rerun; chưa dùng vào composite.
- **Rerun grid weight {0,10,15,25} × ngưỡng 26** (script
  `scripts/gri-sentiment-rerun.ts`, dataset 5 năm + sentiment 128 ngày có tin):
  **f1 GIỐNG HỆT 0.857 mọi weight** — kết luận theo quy tắc Q09 (Δ ≥ +0.02
  mới đổi): **GIỮ 0 có bằng chứng**. Lý do: tin chỉ phủ ~4 tháng (2026-07→11)
  trong backtest 5 năm — phần còn lại trụ trung tính 50, không thay đổi cảnh
  báo. Data tích lũy đủ sâu (R17a backfill/cron) sẽ rerun lại.

## Backup DB (B3-N33, P0 MVP cut)

DB dev `si_dev` chạy trong container `si-postgres`. **Mất data = chết dự án**
— backup file dump hằng ngày là điều kiện MVP cut trước user thật.

2 script, KHÔNG đụng DB data khi chỉ backup:

- `scripts/backup-db.sh` — `pg_dump` format custom (`-Fc`) qua
  `docker exec si-postgres` → `backups/si-dev-YYYYMMDD.dump`; tự xoá dump cũ
  hơn 7 ngày (retention, chỉnh bằng env `SI_BACKUP_RETENTION`). File cùng
  ngày ghi đè (idempotent — chạy lại không nhân bản). Dump rỗng (0 bytes)
  coi như thất bại, không giữ file rỗng.
- `scripts/restore-db.sh backups/si-dev-YYYYMMDD.dump` — restore ĐÈ data
  hiện tại (`--clean --if-exists`); yêu cầu gõ `restore` để xác nhận
  (bỏ xác nhận bằng env `SI_RESTORE_FORCE=1` — chỉ dùng trong script tự động).
  Kiểm tra file dump bằng `pg_restore --list` TRƯỚC khi đè.

**Mật khẩu**: KHÔNG có password trong script nào. Cả 2 chạy `pg_dump` /
`pg_restore` BÊN TRONG container qua `docker exec` — dùng trust nội bộ của
container (local socket, cấu hình dev mặc định của `si-postgres`). Nếu cần
kết nối từ host (không qua docker exec) thì tự set `PGPASSWORD` trong shell
của bạn — KHÔNG đưa vào script hay commit. Override được: `SI_PG_CONTAINER`,
`SI_PG_USER`, `SI_PG_DB`, `SI_BACKUP_DIR`, `SI_BACKUP_RETENTION`.

**KHÔNG tự kích hoạt cron/launchd** — pattern B3-N15: kích hoạt do SẾP quyết.
File cấu hình không nằm trong repo; nếu Sếp muốn tự động hoá, xem bước 2.

### 3 bước (chạy tay / tự động hoá khi Sếp duyệt)

1. **Chạy tay kiểm tra** (không đụng hệ thống, không đụng DB ngoài đọc):
   ```bash
   bash scripts/backup-db.sh
   ls -lh backups/
   # kiểm file dump đọc được (mục lục custom format):
   docker exec -i si-postgres pg_restore --list < backups/si-dev-$(date +%Y%m%d).dump | head
   ```
   Kỳ vọng: `OK: backups/si-dev-YYYYMMDD.dump (...)`, file >0 bytes,
   `pg_restore --list` in ra mục lục (header "Dumped from database version...").

2. **Tự động hoá (KHI SẾP DUYỆT)** — ví dụ crontab máy dev, 20:00 hằng ngày:
   ```bash
   crontab -e
   # thêm dòng (PATH đủ docker; log ghi đè theo ngày):
   # 0 20 * * * cd /Users/phipham/workspace/smart-invest && ./scripts/backup-db.sh >> /tmp/backup-db.log 2>&1
   ```
   KHÔNG có entry cron nào được thêm tự động bởi WP này — dòng trên chỉ là
   HƯỚNG DẪN để copy khi Sếp duyệt.

3. **Restore khi cần (đã được hướng dẫn cảnh báo trong script)**:
   ```bash
   bash scripts/restore-db.sh backups/si-dev-20261114.dump
   ```

**Khuyến nghị offsite** (backup cùng máy = mất cùng lúc nếu ổ chết/máy mất):
giữ 1 bản sao ngoài máy định kỳ, ví dụ:
- iCloud/USB: copy `backups/si-dev-YYYYMMDD.dump` ra USB hoặc Drive 1 tuần/lần;
- rsync sang máy/NAS khác:
  `rsync -av backups/ user@nas:/backup/smart-invest-db/`;
- cloud object storage (rclone): `rclone copy backups/ remote:smart-invest-db/`.
Dump custom format nén sẵn (~1/10 kích thước DB), phù hợp giữ cả tuần.

---
*baby3 — WP B3-N33, loại A, nhánh `fix/baby3-b3n33`, base develop `e62df98`.*


## GRI hằng ngày + backup DB trên Linux — systemd user timer (si-P0-cron, 03/12)

Máy dev hiện tại chạy Linux nên `gri-daily.launchd.plist` (macOS) không dùng được.
Thay bằng systemd **user** timer trong `scripts/systemd/`:

| Unit | Lịch | Việc |
|---|---|---|
| `si-gri-daily.timer` | 16:30 hằng ngày, `Persistent=true` (máy tắt thì chạy bù khi bật) | `scripts/gri-daily-wrapper.sh` (refresh 4 nguồn → sentiment → chấm GRI → Telegram nếu có env) |
| `si-backup-db.timer` | 03:15 hằng ngày | `scripts/backup-db.sh` (pg_dump -Fc, retention 7 ngày, `backups/` đã gitignore) |

```bash
bash scripts/systemd/install-timers.sh             # cài + bật cả 2 timer (tự thay @REPO@)
bash scripts/systemd/install-timers.sh --status    # lịch kế + 5 dòng journal cuối
bash scripts/systemd/install-timers.sh --uninstall # gỡ sạch
systemctl --user start si-gri-daily.service        # chạy tay ngay 1 lượt
```

- Env bí mật đặt ở `~/.config/smart-invest/env` (chmod 600, **KHÔNG commit**):
  `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `FIREANT_TOKEN`. Thiếu file/biến thì wrapper
  WARN + skip bước đó, GRI vẫn chấm với dữ liệu có sẵn. `FIREANT_TOKEN` vẫn đọc được từ
  `~/.config/smart-invest/fireant-token` như trước.
- Log: wrapper vẫn ghi `/tmp/gri-daily-YYYYMMDD.log`; trạng thái service xem bằng
  `journalctl --user -u si-gri-daily.service`.
- `Linger=no` (mặc định) → timer chỉ chạy khi user đang đăng nhập; muốn chạy cả khi logout:
  `sudo loginctl enable-linger $USER`.

## K3 — vũ trụ VN30 cho bộ lọc theo hồ sơ (2026-12-03)

| File | Nội dung | Nguồn |
|---|---|---|
| `vn30_universe.csv` | 30 mã thành phần VN30 + sàn + mã ICB + ngành (gom từ ICB) + nguồn danh sách + thời điểm lấy | Danh sách: SSI iBoard `iboard-query.ssi.com.vn/stock/group/VN30` (công khai) → dự phòng VNDIRECT finfo `api-finfo.vndirect.com.vn/v4/stocks?q=indexCode:VN30`; ngành: FireAnt `/symbols/{S}/profile` |
| `vn30_stocks.csv` | `date,ticker,close,adj_close,value` từ 2022-01-01: giá đóng cửa VND, giá ĐÃ điều chỉnh (`close / adjRatio` của FireAnt) và giá trị khớp lệnh trong phiên (VND) | FireAnt `/symbols/{S}/historical-quotes` (cần token) |

- Tái hiện: `FIREANT_TOKEN=… npx tsx scripts/fetch-vn30-universe.ts` (job hằng ngày `gri-daily-wrapper.sh` tự chạy khi có token). Lấy được < 25 mã → KHÔNG ghi đè file cũ.
- Phải dùng `adj_close` để đo biến động/sụt giảm: giá thô có các bước nhảy do chia cổ tức bằng cổ phiếu (ví dụ ACB 01→02/06/2022: 31.100 → 25.350, thực tế +1,9% sau điều chỉnh).
- Mã mới niêm yết (vd TCX, VPL) có ít phiên → bộ lọc gắn "Chưa đủ dữ liệu" khi < 240 phiên.
| `vn30_fundamentals.csv` (K2, 03/12) | P/E, EPS, vốn hoá, tỷ suất cổ tức, số CP lưu hành, sở hữu nước ngoài, doanh thu + lợi nhuận 4 quý — 1 dòng/mã, `as_of` = ngày lấy | FireAnt `/symbols/{S}/fundamental` (cùng script, cần token) |
