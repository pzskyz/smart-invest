# B3-N02 — POC nguồn dữ liệu giá/tin (R05, giảm rủi ro R1)

- **Người làm**: baby3 — **Ngày POC**: 2026-10-29, phiên thử gọi thật ~03:12–03:25 ICT (mẫu dữ liệu + thời điểm ghi kèm từng nguồn; log raw lưu tạm `/tmp/b3n02/`, không commit để tránh nhồi file lớn).
- **Phạm vi**: 6 loại dữ liệu cần cho Module A/B: cổ phiếu VN · crypto · vàng · tỷ giá · vĩ mô · tin tức/sự kiện địa chính trị.
- **Ràng buộc AC3**: KHÔNG chi tiền, KHÔNG đăng ký gói trả phí, KHÔNG có credential nào được tạo/lưu. Mọi lệnh gọi là `curl` công khai, không key, không cookie, không vượt số lần cho phép có ý định.

## 1. Bảng nguồn theo loại dữ liệu

Ký hiệu: ✅ = đã thử gọi thật thành công (HTTP 200 + dữ liệu thật) · ✗ = thử gọi thất bại (kèm lý do) · ☐ = chỉ khảo sát, chưa thử (ghi lý do).

### 1.1 Giá cổ phiếu VN

| Nguồn | Phí/license | Cách gọi | Kết quả thử thật | Ổn định/rate limit | Đề xuất |
|---|---|---|---|---|---|
| **CafeF** `GET https://cafef.vn/du-lieu/ajax/pagenew/datahistory/pricehistory.ashx?Symbol=VCB&StartDate=...&EndDate=...&PageIndex=1&PageSize=3` | Endpoint không chính thức, công khai | curl, không key | ✅ 200, dữ liệu thật: VCB đóng cửa 57.5 (+2,50%) ngày 28/10/2026; VNINDEX 1766.65; TotalCount 246 (03:15 ICT) | Chưa đo hạn mức; URL cũ `s.cafef.vn/...` đã 301 sang host này và **mất query** khi redirect | **CHÍNH** — lịch sử giá đầy đủ, có giá điều chỉnh, KL/GT khớp lệnh |
| **Yahoo Finance** `GET https://query1.finance.yahoo.com/v8/finance/chart/VCB.VN?range=5d&interval=1d` | Không chính thức, công khai | curl + UA trình duyệt | ✅ 200: `VCB.VN`, sàn HOSE, currency VND, regularMarketTime 1793173517 (=28/10/2026) (03:14 ICT) | Yahoo thỉnh thoảng cần UA; chưa thấy rate limit ở mức POC | **Fallback 1** — che phủ cả cổ phiếu US |
| **VNDirect** `GET https://finfo-api.vndirect.com.vn/v4/stock_prices?q=code:VCB~date:...` | Không chính thức | curl | ✗ timeout 20s từ mạng hiện tại | Chưa kết luận — cần thử từ mạng khác | Fallback 2 (khi đã xác nhận lại) |
| **SSI iBoard** `GET https://iboard.ssi.com.vn/dchart/api/history?...` | Không chính thức | curl | ✗ 200 nhưng trả về HTML SPA, không phải JSON API | API nội bộ chưa xác nhận — cần bắt request thật từ trình duyệt | Dự phòng (cần F12 thêm 1 bước) |

### 1.2 Crypto

| Nguồn | Phí/license | Cách gọi | Kết quả thử thật | Ổn định/rate limit | Đề xuất |
|---|---|---|---|---|---|
| **CoinGecko** `GET https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd,vnd` | Free, không key | curl | ✅ 200: `{"bitcoin":{"usd":81153,"vnd":2097792300},"ethereum":{"usd":2359.95,"vnd":61004704}}` (03:12 ICT) | Free tier có hạn mức/phút (docs của họ); đủ cho job hằng ngày | **CHÍNH** — có giá quy đổi VND sẵn |
| **Binance** `GET https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT` | Free, không key | curl | ✅ 200: `{"symbol":"BTCUSDT","price":"81214.16000000"}` (03:12 ICT) | Public REST ổn định, weight-based | **Fallback 1** — realtime, chuẩn tick |
| **CoinCap** `GET https://api.coincap.io/v2/assets/bitcoin` | Free, không key | ☐ chưa thử (2 nguồn ✅ đã đủ AC1 cho loại này) | — | — | Fallback 2 |

### 1.3 Vàng

| Nguồn | Phí/license | Cách gọi | Kết quả thử thật | Ổn định/rate limit | Đề xuất |
|---|---|---|---|---|---|
| **gold-api.com** `GET https://api.gold-api.com/price/XAU` | Free, không key | curl | ✅ 200: XAU **$4,067.90/oz**, `updatedAt 2026-10-28T20:22:58Z` (03:24 ICT) | Cập nhật gần realtime | **CHÍNH (vàng thế giới)** |
| **SJC** `https://sjc.com.vn/xml/tygiavang.xml` và `/` | Công khai trên web chính | curl + WebFetch | ✗ 403 **Cloudflare challenge** ở cả 2 cách gọi; endpoint legacy `Giavang.txt` 404 | Trang chính bật chống bot | Rủi ro mở (R-G1): SJC/nhẫn trơn **chưa có nguồn máy được** — cần thử từ trình duyệt thật/hợp đồng dữ liệu; POC dùng XAU làm proxy kèm tỷ giá |
| **DOJI** `web.doji.vn/sjc-giavang/GetGoldPrice.ashx` | — | curl | ✗ không phân giải được tên miền | — | Fallback (kiểm tra domain mới) |
| **goldprice.org** `data-asg.goldprice.org/dbXRates/VND` | — | curl + UA | ✗ 403 Forbidden | — | Fallback (thử lại với header khác) |
| vnappmob `/api/v2/gold`, **btmc.vn** `ty-gia-vang.php` | — | curl | ✗ 404 | — | Loại khỏi danh sách |

### 1.4 Tỷ giá (USD/VND)

| Nguồn | Phí/license | Cách gọi | Kết quả thử thật | Ổn định/rate limit | Đề xuất |
|---|---|---|---|---|---|
| **open.er-api** `GET https://open.er-api.com/v6/latest/USD` | Free, không key | curl | ✅ 200: USD→VND **25,805.82** (mid-market), `time_last_update 2026-10-28 00:02 UTC` (03:16 ICT) | Cập nhật 1 lần/ngày; fair-use theo docs | **CHÍNH** — đơn giản, không key |
| **Vietcombank** `ExrateXML.aspx` / portal `XERateHTML.aspx` | Công khai trên web chính | curl + UA | ✗ XML 302→404; portal timeout 20s | Endpoint đã đổi/thu hồi | **Fallback 1** (giá mua/bán ngân hàng — cần tìm URL hiện hành từ trình duyệt; mid-market ≠ giá ngân hàng, cần 1 nguồn bank-rate cho A3) |
| **Frankfurter** `GET https://api.frankfurter.dev/v1/latest?base=USD&symbols=VND` | Free (ECB) | curl | ✗ 404 — bộ rate ECB không có VND | — | Loại cho VND |
| ExchangeRate-API (bản có key) | Free tier có key | ☐ chưa thử (AC3: cần duyệt trước khi tạo key) | — | — | Fallback 2 khi cần hạn mức cao hơn |

### 1.5 Vĩ mô (CPI, lãi suất…)

| Nguồn | Phí/license | Cách gọi | Kết quả thử thật | Ổn định/rate limit | Đề xuất |
|---|---|---|---|---|---|
| **World Bank** `GET https://api.worldbank.org/v2/country/VNM/indicator/FP.CPI.TOTL.ZG?format=json` | Free, không key | curl | ✅ 200: CPI VN 2025 = **3.31%/năm**, `lastupdated 2026-10-08` (03:17 ICT) | Ổn định, miễn phí, dùng được cho GRI trụ Vĩ mô | **CHÍNH** (hàng năm, đa chỉ báo) |
| **IMF DataMapper** `GET https://www.imf.org/external/datamapper/api/v1/PCPIPCH/VNM` | Free, không key | curl | ✅ 200: VNM lạm phát 2028: 4.7 · 2029: 4.6 · 2030: 4.2 · 2031: 3.8 (03:21 ICT) | Response lớn (~120KB), ổn định | **Fallback 1** — có **dự báo** tới 2031 |
| **FRED** `fredgraph.csv?id=CPIAUCSL` (không cần key) | Free | curl | ✗ mạng hiện tại không tới được fred.stlouisfed.org (HTTP/2 err, timeout 2 lần) | — | **Fallback 2** — chạy từ worker/network khác; API chính thức cần key (AC3: phải duyệt) |

### 1.6 Tin tức / sự kiện địa chính trị

| Nguồn | Phí/license | Cách gọi | Kết quả thử thật | Ổn định/rate limit | Đề xuất |
|---|---|---|---|---|---|
| **VnExpress RSS** `https://vnexpress.net/rss/tin-moi-nhat.rss` | Free, công khai | curl | ✅ 200, RSS 53KB (03:21 ICT) | Ổn định, nhiều chuyên mục RSS | **CHÍNH** (tin VN) |
| **Tuổi Trẻ RSS** `https://tuoitre.vn/rss/tin-moi-nhat.rss` | Free, công khai | curl | ✅ 200, RSS 42KB (03:22 ICT) | Ổn định | **Fallback 1** |
| **GDELT** `GET https://api.gdeltproject.org/api/v2/doc/doc?query=...&mode=artlist&format=json` | Free, không key | curl ×3 | ✗ 429 cả 3 lần (cách nhau 7–20s) — thông điệp server: *"limit requests to one every 5 seconds"*; IP này bị siết nghiêm ngặt hơn | Endpoint hoạt động, rate limit nghiêm — cần worker ≥1 lần/30–60s + backoff | **Fallback 2** (sự kiện toàn cầu có cấu trúc) |
| **ACLED** (sự kiện xung đột có cấu trúc) | Cần đăng ký free/licensing | ☐ **không thử** — AC3 cấm tự đăng ký | — | — | Ghi hướng dẫn: đăng ký tài khoản free tại acledaccess.org → **chờ Manager duyệt** trước khi tạo |

## 2. Khuyến nghị tổng hợp (AC2 — chính + ≥2 fallback mỗi loại)

| Loại | Chính | Fallback 1 | Fallback 2 |
|---|---|---|---|
| Cổ phiếu VN | CafeF (URL mới đã xác nhận) | Yahoo `VCB.VN` | VNDirect (cần xác nhận lại) / SSI (bắt request) |
| Crypto | CoinGecko (có VND) | Binance | CoinCap |
| Vàng | gold-api.com XAU | SJC qua trình duyệt/hợp đồng dữ liệu (chưa có — R-G1) | goldprice.org (retry) |
| Tỷ giá | open.er-api (mid-market) | Vietcombank (URL mới cần tìm) | ExchangeRate-API bản key (cần duyệt) |
| Vĩ mô | World Bank | IMF DataMapper (có dự báo) | FRED fredgraph.csv (từ network khác) |
| Tin tức | RSS VN (VnExpress/Tuổi Trẻ) | GDELT (backoff ≥30s) | ACLED (chờ duyệt đăng ký) |

## 3. Rủi ro & lưu ý cho BA/Cô cô

1. **R-G1 (vàng SJC/nhẫn trơn)**: chưa lấy được từ máy — mọi nguồn VN đều 403/404. Đề xuất: MVP hiển thị vàng thế giới (XAU) + tỷ giá, và dùng nhập tay cho vàng VN; tìm nguồn SJC qua trình duyệt thật hoặc hợp đồng dữ liệu trước Phase 1.
2. **R-G2 (giá mua/bán ngân hàng)**: chưa có nguồn bank-rate hoạt động; mid-market ≠ giá VCB thực tế. Ảnh hưởng A3 (định giá tiền gửi/tiết kiệm) — cần 1 nguồn bank-rate trước khi làm module tiền gửi.
3. **R-G3 (license)**: CafeF/Yahoo là endpoint **không chính thức** — POC chỉ chứng minh khả thi kỹ thuật, **chưa chứng minh quyền sử dụng thương mại** (khớp mục 8 plan v0.2: "dữ liệu giá phải dùng nguồn có quyền sử dụng"). Cần lộ trình đàm phán license chính thức trước public launch.
4. **AC3 tuân thủ**: không chi tiền, không đăng ký gói nào, không key/credential nào xuất hiện trong POC/repo/log. ACLED + ExchangeRate-API (bản key) là 2 đăng ký free cần Manager duyệt nếu muốn dùng.

## 4. Cách tái hiện (reviewer chạy được)

Mỗi nguồn ở bảng trên là 1 lệnh `curl` nguyên vẹn (URL trong cột "Cách gọi"), không cần header đặc biệt trừ UA trình duyệt ở Yahoo/goldprice. Chạy lại tại thời điểm bất kỳ sẽ ra giá mới hơn mẫu ghi trong bảng.

---
*baby3 — WP B3-N02, loại A, nhánh `fix/baby3-b3n02`, base develop `57b9a89`.*
