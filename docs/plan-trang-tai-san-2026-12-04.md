# Plan: làm lại trang Tài sản (#/assets) — 04/12/2026

Nguồn: phản hồi trực tiếp của sếp ngày 04/12 (đã xác nhận). Người làm: m3f-si-worker-1 (web + API tài sản). Leader review + merge.

## Yêu cầu của sếp (nguyên văn rút gọn)
1. Chưa có **sản phẩm đầu tư** và **lợi tức trung bình trả về**.
2. Giao diện quản lý tài sản "khá tệ": **nhóm tài sản phải định sẵn**, thêm **1 mục "Khác"** là đủ — không bắt người dùng tự thêm từng nhóm thủ công (không nên có quá nhiều loại nhóm tự tạo).
3. **Định giá tự động** hiện chỉ hỗ trợ mã chứng khoán; cần cả **crypto, vàng, …**.
4. "Điền **số lượng và đơn giá** không để làm gì à?" — phải thấy rõ nó dùng để làm gì (giá trị = SL × đơn giá, lãi/lỗ so với giá vốn).
5. Trong nhóm, các **ô nhập thêm tài sản hiện ra vô duyên** — chỉ hiện khi người dùng đang thêm tài sản.

## Quyết định thiết kế (leader đã chốt — không cần hỏi lại)
### D1. Nhóm định sẵn
- Bộ nhóm cố định (theo loại tài sản đã có trong `asset_class`): **Tiền gửi & tiết kiệm · Vàng · Chứng khoán (cổ phiếu/quỹ/ETF) · Crypto · Bất động sản · Bảo hiểm · Khoản cho vay · Nợ · Phương tiện · Khác**. Gom bớt khi hiển thị nếu thấy dài (ví dụ Bảo hiểm/Phương tiện/Khoản cho vay vào "Khác" — worker đề xuất, ghi docs).
- Người dùng KHÔNG tạo/đổi tên nhóm trong UI. Nhóm được tạo tự động cho mỗi người (idempotent, ví dụ `ensure` khi tải trang hoặc khi tạo tài sản). Tài sản mới tự vào nhóm theo loại tài sản — không có ô chọn nhóm.
- Dữ liệu cũ: nhóm tự tạo đang có giữ nguyên, hiển thị như "Nhóm cũ" ở cuối (không mất dữ liệu); không còn nút tạo nhóm mới. Route `POST /api/asset-groups` giữ (ma trận IDOR) nhưng UI không dùng.

### D2. Sản phẩm đầu tư + lợi suất trung bình
- API đọc `GET /api/investment-products` (cần đăng nhập, dữ liệu tham chiếu chung): theo loại tài sản, danh sách sản phẩm phổ biến tại VN (tiền gửi tiết kiệm ngân hàng; vàng miếng/vàng nhẫn; cổ phiếu niêm yết (chỉ số VN-Index/VN30); chứng chỉ quỹ mở/ETF; trái phiếu; crypto (BTC/ETH); bất động sản…).
- Mỗi sản phẩm: `avgReturnPct` (lợi suất bình quân năm — CAGR lịch sử từ dataset trong `research/data` hoặc lãi suất tiết kiệm từ dữ liệu có sẵn), `period` (từ–đến), `source`, `asOf`, `riskNote` trung tính (biến động/maxDD lịch sử), `liquidity`.
- Quy tắc: CHỈ dữ kiện lịch sử có nguồn + ngày; nhãn "kết quả quá khứ — không cam kết"; KHÔNG mua/bán/nên/khuyến nghị, KHÔNG giá mục tiêu, KHÔNG xếp hạng "tốt nhất". Sản phẩm không đủ dữ liệu → `avgReturnPct: null` + lý do (không bịa số).
- Web: khối "Sản phẩm đầu tư tham khảo" trên trang Tài sản (theo nhóm đang xem), bảng DataTable: sản phẩm · lợi suất bình quân (kỳ, nguồn) · biến động · thanh khoản. Từ sản phẩm có nút "Thêm vào tài sản của tôi" (điền sẵn loại + mã).
- Cổ phiếu Mỹ KHÔNG đưa vào danh mục sản phẩm (nhà đầu tư cá nhân tại VN không đầu tư trực tiếp được).

### D3. Định giá tự động mở rộng
- Hiện: `valuation_mode='auto'` + `meta.symbol` → `price_snapshot` (FireAnt/CafeF/CoinGecko, chủ yếu cổ phiếu).
- Mở rộng `POST /api/portfolio/refresh-prices` + `computeMarketValuation`:
  - **Crypto**: mã (BTC, ETH, …) giá USD từ CoinGecko × tỷ giá USD/VND (dataset `usdvnd.csv`/nguồn có sẵn) → VND. Lưu rõ nguồn + ngày.
  - **Vàng**: giá vàng thế giới quy đổi VND/chỉ hoặc /lượng (GC=F × USDVND ÷ 31,1035 g × 3,75 g/chỉ), nhãn rõ "chưa gồm chênh lệch giá trong nước (SJC...)"; nếu có nguồn giá vàng VN công khai ổn định thì ưu tiên, kèm nguồn — worker khảo sát, không bịa.
  - **Tiền gửi/tiết kiệm**: tính lãi dồn tự động theo lãi suất + kỳ hạn người dùng nhập (valuation_mode 'cashflow' nếu đã có logic) — nếu chưa có thì ghi vào docs là việc sau, không làm nửa vời.
  - Loại khác (bất động sản, xe…): giữ nhập tay, nhưng nhắc định giá lại (đã có).
- Mọi giá tự động: hiển thị nguồn + thời điểm; thất bại → báo lý do cụ thể từng mã, không im lặng.

### D4. Số lượng × đơn giá
- Form thêm tài sản/giao dịch hiển thị **xem trước giá trị = SL × đơn giá** (và phí nếu có) ngay khi gõ.
- Danh sách tài sản hiển thị: SL · giá vốn bình quân · giá hiện tại (tự động hoặc nhập tay) · giá trị · **lãi/lỗ so với giá vốn** (dấu +/−, trung tính, không đỏ/xanh) · % tỷ trọng trong nhóm.
- Làm rõ chỗ đang "không để làm gì": rà code xem SL/đơn giá hiện nuôi những phép tính nào (itemSummary, portfolio summary, market valuation) và nối để mọi nơi cùng một nguồn số.

### D5. Bố cục / hành vi
- Mặc định mỗi nhóm chỉ hiện **danh sách tài sản + tổng**. Nút "Thêm tài sản" (một nút, đầu trang) mở **form dạng hộp thoại/ngăn kéo**; "Ghi giao dịch" là nút trong từng dòng, mở khi bấm. KHÔNG còn form nằm sẵn trong nhóm.
- Dùng bộ `ui/` + `shell/` đã có; tệp ≤ 250 dòng; màu trung tính; mobile 375 px không tràn ngang.
- Giữ test hiện có (đổi test nào thì ghi lý do); thêm test cho mỗi hành vi mới.

## Công việc (giao theo thứ tự, mỗi mục = 1 REVIEW-REQ)
| Task | Nội dung | Nghiệm thu |
|---|---|---|
| **si-assets-1** | D1 nhóm định sẵn (API ensure + web bỏ tạo nhóm; tài sản tự vào nhóm theo loại; nhóm cũ giữ) + D5 (nút Thêm tài sản mở hộp thoại; bỏ form nằm sẵn) | Không còn ô nhập nằm sẵn; không tạo được nhóm thủ công trong UI; test cũ + mới xanh; IDOR/audit đầy đủ |
| **si-assets-2** | D4 SL × đơn giá: xem trước, giá vốn, lãi/lỗ, tỷ trọng; rà nguồn số | Số khớp giữa trang Tài sản / Tổng quan / định giá thị trường (test chéo) |
| **si-assets-3** | D3 định giá tự động crypto + vàng (+ tiền gửi nếu khả thi) | Test với fetcher giả; chạy thật 1 lần với dữ liệu thật và báo kết quả; nguồn+ngày hiển thị |
| **si-assets-4** | D2 sản phẩm đầu tư + lợi suất bình quân (API + khối trên trang) | Số lấy từ dataset có nguồn/kỳ; deny-list (mua/bán/nên/khuyến nghị) qua test; null có lý do |

## Cách làm việc (như plan UI)
- Worktree riêng, nhánh `assets-redesign` từ `develop` mới nhất; không push `develop`; REVIEW-REQ kèm SHA + tsc + vitest (web + api) + lint; si-assets-4 cuối chạy full gate + e2e.
- Được phép sửa `apps/api`, `packages/shared` (schema), `packages/backtest` (tính lợi suất) cho phạm vi trên; migration drizzle phải sinh snapshot (`drizzle-kit generate`, không viết tay).
- Ràng buộc pháp lý như mọi trang: không mua/bán/nên/khuyến nghị; không giá mục tiêu; màu trung tính; disclaimer luôn hiện; sản phẩm/nhóm nêu theo LOẠI + dữ kiện có nguồn.
- Không secret trong code/tin bus. Quyết định thiết kế nhỏ: tự chọn + ghi docs; chỉ BLOCKED khi vướng thật.
