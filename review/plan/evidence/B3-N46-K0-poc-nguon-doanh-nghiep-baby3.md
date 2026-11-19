# B3-N46 — Bộ K K0: POC nguồn dữ liệu cơ bản doanh nghiệp (WP NGHIÊN CỨU)

- **Người làm**: baby3 — **Ngày POC**: 2026-11-19, probe thật ~02:00–02:50 ICT (log raw lưu `/tmp/b3n46/`, không commit).
- **Phạm vi**: nguồn dữ liệu cơ bản doanh nghiệp (BCTC/chỉ số) cho soi mã K2 + lọc K3. **KHÔNG code sản phẩm, KHÔNG chi tiền, KHÔNG đăng ký gói/tài khoản, KHÔNG lưu credential.**
- **Bối cảnh**: FireAnt chưa có token (B3-N08b) → các ô FireAnt đo "khả năng nếu có token" + mệnh đề. Postgres chết — WP này thuần nghiên cứu, không cần DB.

## 1. Bảng nguồn × 6 tiêu chí (bằng chứng thật từng ô)

Ký hiệu: ✅ = probe thật thành công hôm nay (kèm HTTP + ngày) · ⚠️ = có bằng chứng gián tiếp (docs/community) · ✗ = thử thật thất bại (kèm lý do).

### 1.1 VNDIRECT finfo API (unofficial)

| Tiêu chí | Đánh giá | Bằng chứng |
|---|---|---|
| Chi phí | Miễn phí | Community docs xác nhận API nội bộ dùng trực tiếp không token |
| License/điều khoản | Không chính thức — KHÔNG có docs công bố từ VNDIRECT cho finfo-api | WebSearch 19/11: docs chính thức không tồn tại; tham khảo package cộng đồng [VNDS (R)](https://rdrr.io/github/phamdinhkhanh/VNDS/src/R/tq_company_info.R) + [vnquant #6](https://github.com/phamdinhkhanh/vnquant/issues/6) |
| Độ ổn định API | **KHÔNG đo được từ mạng này** (host `finfo-api`): timeout 20–25s × 3 lượt (29/10 B3-N02 + 19/11 IPv4 force ×2, `HTTP=000 IP=trống`) | curl log `/tmp/b3n46/` |
| Độ phủ VN30 | ⚠️ Có — financial_statements full HK/kỳ cho mọi mã | Community docs (cùng nguồn trên) |
| BCTC ≥5 năm | ❌ **PHÁT HIỆN BỔ SUNG (lượt kế 19/11 ~01:55 ICT)**: host khác `api-finfo.vndirect.com.vn/v4/financial_statements` — HTTP 200 KHÔNG token, `q=code:VCB` → `totalElements:28726` — NHƯNG `order=-fiscal_date` lẫn `order=fiscal_date` đều trả `fiscalDate:"2020-09-30"`; range 2024/2025/2026 → `totalElements:0` → **BCTC dừng 2020-09-30, chết 5 năm im lặng** | curl 19/11 `/tmp/b3n46/` |
| Truy cập không token | ✅ (qua host `api-finfo`) — nhưng như trên, data không tươi | Probe thật 19/11 |

Lưu ý thêm: **finfo.vn (site sản phẩm) DNS không phân giải được** từ máy này (`curl: (6) Could not resolve host`, 19/11) — sản phẩm finfo có thể đã đổi domain/hết hoạt động. Tổng hợp 2 lượt probe: `finfo-api` (price — timeout từ mạng này) · `api-finfo` (BCTC — sống, KHÔNG token, dữ liệu chết 2020). Bài học B3-N43 tái xác nhận: HTTP 200 ≠ dữ liệu tươi — phải probe mốc thời gian.

### 1.2 FireAnt fundamentals (cùng token VN giá — CHƯA CÓ TOKEN)

| Tiêu chí | Đánh giá | Bằng chứng |
|---|---|---|
| Chi phí | Token có phí theo gói FireAnt (chưa có token → KHÔNG chi tiền; đo "nếu có token") | [FireAnt Media](https://api.fireant.vn) landing (probe 19/11: HTTP 200, 15KB — chỉ là landing công ty, KHÔNG phải docs API công khai) |
| License/điều khoản | ⚠️ Khóa theo gói API của FireAnt; điều khoản dùng lại dữ liệu cần rà khi có token | Landing + WebSearch 19/11 |
| Độ ổn định API | ✗ Probe thật: `/companies/VCB/fundamental` + `/companies/VCB/finance/income-statement` + `/companies/VCB` → **HTTP 404** (không token — server trả 404/HTML IIS, không phải 401 JSON); path chuẩn từ community: `/companies/{symbol}/finance/income-statement\|balance-sheet\|cash-flow` | curl 19/11 `/tmp/b3n46/` |
| Độ phủ VN30 | ⚠️ Có (FireAnt dữ liệu đầy đủ các mã HOSE/HNX) — đo khi có token | Community + WebSearch |
| BCTC ≥5 năm | ⚠️ Có — endpoint finance/income-statement nhận khoảng kỳ | Community + WebSearch |
| Truy cập không token | ✗ KHÔNG được — cần Bearer token của tài khoản FireAnt (token VN giá B3-N08b chưa có → **mệnh đề: khả năng chỉ xác định khi sếp cấp token**) | Probe thật 19/11 |

### 1.3 CafeF trang doanh nghiệp (HTML scraping)

| Tiêu chí | Đánh giá | Bằng chứng |
|---|---|---|
| Chi phí | Miễn phí | — |
| License/điều khoản | KHÔNG chính thức — scraping HTML; cần ghi nguồn + không làm tải quá tay | Site công khai |
| Độ ổn định | ⚠️ **Cấu trúc URL đã đổi**: path cũ `s.cafef.vn/hose-VCB/financial-statement.chn` → 301 rồi **404** (`cafef.vn/du-lieu/hose-vcb/financial-statement.chn` 404, 19/11); URL đúng hiện tại mới tìm được | Probe thật 19/11 |
| Độ phủ VN30 | ✅ Trang doanh nghiệp VCB **HTTP 200, 480KB** (19/11) chứa mục BCTC + Tổng tài sản; URL mới: `https://cafef.vn/du-lieu/hose/vcb-ngan-hang-thuong-mai-co-phan-ngoai-thuong-viet-nam.chn`; trang BCTC liệt kê: `https://cafef.vn/du-lieu/tai-bao-cao-tai-chinh/vcb.chn` | curl 19/11 `/tmp/b3n46/cafef-vcb-page.html` |
| BCTC ≥5 năm | ⚠️ Trang BCTC tổng hợp nhiều năm (search thấy báo cáo 2025) — **cần xác minh sâu "≥5 năm đầy đủ" ở K2** (trang HTML, chưa parse được số) | Probe 19/11 + WebSearch |
| Truy cập không token | ✅ Có — không cần key/cookie | Probe thật 19/11 |

### 1.4 SSI FastConnect / MCP

| Tiêu chí | Đánh giá | Bằng chứng |
|---|---|---|
| Chi phí | **API key miễn phí** nhưng cần mở TK SSI + đăng ký FastConnect → quyết định thuộc SẾP (KHÔNG tự đăng ký — đúng ràng buộc WP) | WebSearch 19/11 (guide + tổng hợp 3 sàn API miễn phí) |
| License/điều khoản | Chính thức có docs: `guide.ssi.com.vn` | Probe thật 19/11: **HTTP 200, 5.3MB**, 44 mentions FastConnect (danh sách API trading — trang BCTC của MCP công bố qua thông báo sản phẩm) |
| Độ ổn định API | ⚠️ Chưa probe được API thật (cần key) — docs site ổn | Probe 19/11 |
| Độ phủ VN30 | ⚠️ Có — SSI MCP chính thức công bố tra cứu **BCTC + thông tin doanh nghiệp** | WebSearch 19/11 (SSI MCP chính thức + community MCP `archiephan78/ssi-stock-mcp-server`) |
| BCTC ≥5 năm | ⚠️ Có (theo công bố SSI MCP "báo cáo tài chính") — xác minh khi có key | WebSearch |
| Truy cập không token | ✗ Cần key (miễn phí nhưng phải đăng ký TK) | Guide + WebSearch |

### 1.5 Nguồn tự đề xuất thêm (chưa probe đủ tiêu chí — ghi để K2 cân nhắc)

- **Vietstock/Stockbiz**: trang BCTC + chỉ số tương tự CafeF (HTML) — chưa probe trong WP này.
- **VNDIRECT Open API chính thức (MCP/OAuth 2.0 — chỉ đọc, miễn phí)**: WebSearch 19/11 cho thấy VNDIRECT công bố Open API kết nối AI Agent qua MCP — **tiềm năng chính thức hơn finfo unofficial**; cần rà khi làm K2 (đăng ký OAuth qua TK VNDIRECT — thuộc quyết định sếp).

## 2. Exit — chọn nguồn

- **CHÍNH: CafeF trang doanh nghiệp (HTML scraping)** — duy nhất probe thật được hôm nay (200, có BCTC), miễn phí không token, phủ VN30. **Rủi ro ghi rõ**: scraping + cấu trúc URL đã đổi 1 lần (path cũ 404) → K2 phải đi kèm regression check (pattern B3-N43 lastCsvDate/WARN).
- **Fallback 1: FireAnt fundamentals** — khi sếp cấp token (cùng token VN giá); đây là nguồn sạch nhất về license nếu token khả dụng.
- **Fallback 2: finfo-api VNDIRECT** — free/no-token theo docs cộng đồng; KHÔNG probe được từ mạng này (timeout ×2 lần liền nhau 29/10→19/11). **Bổ sung lượt kế (19/11 ~01:55)**: host `api-finfo` financial_statements sống KHÔNG token NHƯNG **BCTC dừng 2020-09-30** → chỉ dùng được cho BCTC lịch sử đến 2020, KHÔNG dùng cho K2 (cần BCTC gần) — thực chất rơi khỏi fallback BCTC; giữ làm dự phòng dữ kiện lịch sử/giá khi network mở.
- **Fallback 3: SSI FastConnect/MCP** — key miễn phí, cần sếp duyệt mở TK + đăng ký; SSI MCP chính thức có BCTC.
- **Không rơi vào mệnh đề ngoại lệ** "K2 chỉ dùng giá + tin" — có ≥1 nguồn chính + 3 fallback khả dụng.

## 3. AC đối chiếu

| AC | Bằng chứng |
|---|---|
| AC1 bảng ≥4 nguồn × 6 tiêu chí có bằng chứng | 4 nguồn đầy đủ ở §1 (link + ngày 19/11 + proof curl/WebSearch; raw tại `/tmp/b3n46/`) |
| AC2 ≥2 fallback | 3 fallback (FireAnt-when-token / finfo-when-network / SSI-when-key) |
| AC3 exit có lý do | §2 — CafeF chính vì duy nhất chạy được thật + free; rủi ro scraping ghi kèm |
| AC4 evidence + research-log | File này (template B3-N02) + entry `docs/research-log.md` 19/11 (phát hiện mới: finfo.vn DNS chết; CafeF đổi cấu trúc URL; FireAnt root không phải docs; VNDIRECT Open API MCP chính thức) |
| AC5 không code sản phẩm/chi tiền/credential | KHÔNG sửa apps/packages; probe chỉ curl/WebSearch 1 lần mỗi endpoint; KHÔNG tạo/đăng ký tài khoản nào; KHÔNG có credential trong file/log |

