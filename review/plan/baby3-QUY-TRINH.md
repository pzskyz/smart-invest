# baby3-QUY-TRINH — đặc tả WP của baby3

Luật cứng áp dụng: mục 0 của `ZCODE-QUY-TRINH.md` (trên develop). Quy trình phối hợp: `QUY-TRINH-LAM-VIEC.md`.

Quy tắc: mỗi WP một mục `### <WP>` nối cuối file; ghi chú/nhật ký nối cuối, không sửa phần trên.

### B3-N01 — Soát kế hoạch sản phẩm với tư cách QA nghiệp vụ (nguồn R02)

- **Loại**: A (không cần slot).
- **Mục tiêu**: `docs/product-plan.md` v0.1 đang là Draft — cần một lượt soát độc lập trước khi BA nâng lên DUYỆT làm baseline xây dựng.
- **Việc làm**:
  1. Đọc toàn bộ `docs/product-plan.md` (13 mục) và entry mới nhất của `docs/research-log.md`.
  2. Từng mục một, ghi nhận xét: AC/tiêu chí thiếu hoặc không kiểm chứng được; giả định rủi ro; chỗ mâu thuẫn nội bộ; câu hỏi cho BA.
  3. Ghi kết quả vào `.team/out/baby3-B3-N01.md` (kênh dự phòng — Cô cô sẽ chép vào `review/plan/evidence/`), cấu trúc: nhận xét theo mục 1–13 → "TOP 3 RỦI RO" → "CÂU HỎI CẦN BA (đánh số)".
  4. Post lên board: `.team/post.sh baby3 coco CHO-REVIEW B3-N01 "đã soát 13 mục, <n> câu hỏi cho BA"`.
- **AC (BA nghiệm thu)**:
  - AC1: file out/ có nhận xét cho **từng** mục 1–13 (đủ đủ, mục nào ổn ghi "OK" + lý do ngắn).
  - AC2: có mục "CÂU HỎI CẦN BA" đánh số, mỗi câu hỏi cụ thể (không hỏi chung chung "cần rõ hơn").
  - AC3: đã post `CHO-REVIEW B3-N01` kèm đường dẫn file.
- **Nghiệm thu**: BA trực tiếp nghiệm thu (đây là việc nghiệp vụ).

### B3-N08b — FireAnt API lấy VN-Index/VN30 ≥3 năm (Q04(2) giải pháp; sếp cấp tài khoản 2026-10-29)

- **Loại**: A (không cần slot — chỉ gọi API + ghi CSV + cập nhật README).
- **Mục tiêu**: dùng FireAnt web API (đã dò thành công bởi Cô cô) lấy VN-Index + VN30 lịch sử **5 năm** (2020-01-01→2025-10-29), thay thế proxy ETF FUESSV30 — backtest GRI dùng index thật.
- **Chỉ đạo sếp 2026-10-29**: "3-5 năm đã quá đủ — lấy quá khứ dự đoán tương lai mà không kèm sự kiện kinh tế chính trị xung quanh thì đâu có giá trị gì". → Chỉ lấy 5 năm (không 10 năm); README phải ghi rõ hạn chế: data giá trần trống không có ngữ cảnh — mọi backtest/Monte Carlo phải **gắn bối cảnh vĩ mô + địa chính trị** (đã có trụ Vĩ mô GRI B3-N06: DXY, dầu; Module D deep-dive; GDELT/RSS sự kiện — đang phát triển).
- **Bối cảnh**: Cô cô đã dò FireAnt API bằng browser-use (đăng nhập tài khoản sếp cấp) và tìm thấy endpoint hoạt động:
  - **Host**: `restv2.fireant.vn` (hoặc `betarest.fireant.vn` — cùng endpoint, restv2 chính).
  - **Endpoint**: `GET /symbols/{SYMBOL}/historical-quotes?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD&limit=1000`
  - **Tham số bắt buộc**: `startDate` + `endDate` (định dạng `YYYY-MM-DD`); nếu thiếu → 404. `limit` mặc định 20 (chỉ ~1 tháng) — phải truyền `limit=1000` hoặc cao hơn.
  - **Auth**: Bearer JWT token lấy từ `GET https://fireant.vn/api/auth/session` (NextAuth session endpoint — trả `accessToken` field). Token do IdentityServer `accounts.fireant.vn` phát hành, `client_id: fireant.web`, hết hạn ~2036 (long-lived access token).
  - **Kết quả đã verify**: VNINDEX 2.701 phiên (2015-01-05→2025-10-29, limit=10000); VN30 952 phiên (2022-01-04→2025-10-29, limit=1000) — nhưng chỉ lấy 5 năm theo chỉ đạo sếp. Mỗi row có full OHLC + volume + foreign trading.
  - **CORS**: gọi trực tiếp `api.fireant.vn` từ code server (Node.js/curl) KHÔNG bị CORS — CORS chỉ chặn từ browser cross-origin. Server-side gọi thoải mái.
- **Việc làm**:
  1. Worktree `fix/baby3-b3n08b` rẽ từ develop mới nhất.
  2. Viết script `scripts/fetch-fireant.ts` (hoặc `.js` — kệ worker chọn, thuần TypeScript tốt hơn): nhận Bearer token qua **biến môi trường** `FIREANT_TOKEN` (KHÔNG hardcode token, KHÔNG commit token), gọi `restv2.fireant.vn/symbols/VNINDEX/historical-quotes?startDate=2020-01-01&endDate=2025-10-29&limit=1500` + `.../VN30/...&startDate=2020-01-01&endDate=2025-10-29&limit=1500`.
  3. Parse JSON response → CSV chuẩn `date,ticker,close,open,high,low,volume` (cột khớp B3-N04 format). Lưu vào `research/data/vnindex.csv` (thay file cũ 248 phiên) + `research/data/vn30.csv` (thay proxy ETF nếu số liệu đủ).
  4. Cập nhật `research/data/README.md`: nguồn FireAnt `restv2.fireant.vn`, ngày lấy, endpoint + params, cách tái hiện (lưu ý: cần tài khoản FireAnt + NextAuth session → Bearer token; token expire ~2036 nhưng NextAuth session cần refresh khi hết hạn; điều khoản sử dụng FireAnt — kiểm tra có cấm automated access không; ghi rõ "dùng cho backtest nội bộ").
  5. **KHÔNG commit token/credential** vào repo. Script đọc token từ `process.env.FIREANT_TOKEN` — nếu thiếu → in hướng dẫn rồi thoát. Thêm `.env` vào `.gitignore` (nếu chưa có).
  6. Gate: tsc + eslint + vitest (script không cần test riêng — chỉ chạy thật lấy data; nếu viết helper parse thì test helper). File CSV < 1MB mỗi file (AC2).
  7. Commit `research/data/vnindex.csv` + `vn30.csv` + README cập nhật + script (KHÔNG commit `.env`). Post `CHO-REVIEW B3-N08b` kèm số dòng + ngày range.
- **AC (BA nghiệm thu)**:
  - AC1: VN-Index + VN30 **5 năm** dữ liệu daily (2020-01-01→2025-10-29, ≥1000 phiên mỗi chuỗi), cột chuẩn `date,ticker,close,open,high,low,volume`. README ghi rõ hạn chế: data giá chỉ là giá — phải gắn bối cảnh vĩ mô/địa chính trị khi backtest (chỉ đạo sếp).
  - AC2: README ghi nguồn FireAnt + endpoint + params + cách tái hiện + ngày lấy + ghi chú điều khoản; tổng data < 5MB, mỗi file < 1MB.
  - AC3: KHÔNG commit token/credential/password vào repo; script đọc token từ env var; `.env` trong `.gitignore`; không API trả phí.
  - AC4: không đụng `apps/`, `packages/`, `docs/` (ngoài `research/data/` + `scripts/` + `.gitignore`); vitest xanh (nếu có test helper).
- **Nghiệm thu**: BA trực tiếp.
- **Độ ưu tiên**: làm ngay sau khi B3-N08 sửa xong + gộp.
- **Q04 cập nhật**: Q04(2) "key free FireAnt" → ĐÃ GIẢI QUYẾT (sếp cấp tài khoản, Cô cô dò endpoint thành công). Hợp đồng dữ liệu Q04(3) vẫn CẦN SẾP nhưng chỉ cần khi ra public. Cron tích lũy Q04(4) có thể bỏ nếu FireAnt API đủ sâu.

### NHẬT KÝ (nối tiếp dưới đây)

- [2026-10-29 ~03:15] baby3 — B3-N01: đã soát đủ 13 mục + research-log 2026-10-28; kết quả ở `.team/out/baby3-B3-N01.md` (kênh dự phòng, chờ Cô cô chép vào `review/plan/evidence/`): nhận xét từng mục (ký hiệu AC/GD/MT), TOP 3 RỦI RO (nguồn dữ liệu chưa xác nhận; GRI trọng số chưa backtest + chưa có metric; Phase 0 quá dày + thiếu mốc pháp lý/thanh toán), **15 câu hỏi cho BA**. Đã post `CHO-REVIEW B3-N01`. Lưu ý: đầu bài chỉ định `git show develop:...` nhưng spec + `docs/` chưa nằm trên develop (develop = root `4ac0200`) — đã đọc từ working tree, đề nghị commit để có vết.
- [2026-10-29 03:2x] Cô cô — đã chép báo cáo vào `review/plan/evidence/B3-N01-soat-plan-baby3.md`; **BA NGHIỆM THU (B3-N01): ĐẠT** (AC1 đủ 13 mục, AC2 15 câu hỏi cụ thể, AC3 TOP 3 rủi ro). WP HOÀN THÀNH (WP tài liệu, không gộp code). Cả 15 câu hỏi đã được trả trong Q03 `QUYET-DINH.md`; plan nâng v0.2; `docs/` đã commit lên develop.

### B3-N02 — POC nguồn dữ liệu giá/tin (nguồn R05)

- **Loại**: A (không cần slot).
- **Mục tiêu**: giảm rủi ro R1 — chưa một nguồn giá/tin nào được xác nhận. POC phải xong trước khi code nghiệp vụ định giá.
- **Việc làm**:
  1. Với mỗi loại dữ liệu cần cho Module A/B (giá cổ phiếu VN, crypto, vàng, tỷ giá, vĩ mô, tin tức/sự kiện địa chính trị): khảo sát ≥3 nguồn (gợi ý ở mục 4.2 plan v0.2: FireAnt, SSI, CafeF, CoinGecko, Yahoo, FRED, GDELT, RSS báo VN…).
  2. Chọn ≥1 nguồn mỗi loại để **thử gọi thật** (API free/công khai; WebFetch/curl; lưu mẫu response + thời điểm gọi).
  3. Ghi báo cáo `review/plan/evidence/B3-N02-poc-nguon-gia.md` trên nhánh WP `fix/baby3-b3n02` (rẽ từ `develop` mới nhất): bảng nguồn — loại dữ liệu | nguồn | phí/license | cách gọi | kết quả thử thật | độ ổn định/rate limit | đề xuất (chính/fallback). Nếu môi trường không ghi được git → `.team/out/baby3-B3-N02.md` + post board.
  4. Commit lên nhánh WP (chỉ file evidence), message `docs: POC nguồn dữ liệu giá (B3-N02)` + Co-Authored-By; post `CHO-REVIEW B3-N02` kèm hash.
- **AC (BA nghiệm thu)**:
  - AC1: mỗi loại dữ liệu có ≥3 nguồn khảo sát và ≥1 nguồn thử gọi thật thành công (kèm mẫu dữ liệu + thời điểm).
  - AC2: khuyến nghị nguồn chính + ≥2 fallback cho mỗi loại, ghi rõ phí/license/rate limit.
  - AC3: **KHÔNG chi tiền, KHÔNG đăng ký gói trả phí, KHÔNG lưu credential vào repo/log.** Cần tài khoản free thì ghi hướng dẫn và chờ Manager duyệt trước khi tạo.
- **Nghiệm thu**: BA trực tiếp.

### B3-N03 — Khảo sát ≥5 sản phẩm Việt Nam kiểm chứng differentiator (nguồn R06)

- **Loại**: A (không cần slot).
- **Mục tiêu**: kiểm chứng nhận định "chưa thấy sản phẩm VN nào kết hợp cả 4 trụ" — nền của differentiator (Q03 mục 2) — để BA chốt wording plan mục 1.
- **Việc làm**:
  1. Deep-dive 5 sản phẩm VN chưa có entry: **Finhay, TCBS, SSI iBoard, Misa (quản lý tài chính cá nhân), MoneyKeeper** (FireAnt đã có entry 2026-10-28; Investify đã có B2-N01).
  2. Với mỗi sản phẩm: định vị, tính năng đối chiếu 4 trụ (A quản lý tài sản đa loại / B điểm rủi ro toàn cầu quan sát được / C đề xuất theo hồ sơ kỳ vọng / D khám phá & phân tích sâu), giá nếu công khai, điểm mạnh/yếu, nguồn link.
  3. Nối vào **cuối** `docs/research-log.md` (mỗi sản phẩm 1 entry, hoặc 1 entry tổng hợp có bảng so sánh 4 trụ × 5 sản phẩm) — đúng template, KHÔNG sửa nội dung cũ.
  4. Kết thúc bằng mục "KẾT LUẬN KIỂM CHỨNG 4 TRỤ": có/không sản phẩm nào kết hợp cả 4 trụ, kèm bằng chứng cụ thể.
  5. Commit lên nhánh `fix/baby3-b3n03` rẽ từ develop mới nhất (chỉ `docs/research-log.md`), post `CHO-REVIEW B3-N03` kèm hash.
- **AC (BA nghiệm thu)**:
  - AC1: đủ 5 sản phẩm, mỗi cái có nhận xét theo 4 trụ + nguồn link.
  - AC2: có kết luận kiểm chứng rõ ràng (nếu bằng chứng không đủ thì nói rõ "không đủ bằng chứng" và lý do).
  - AC3: chỉ nối thêm cuối research-log; diff không có dòng xóa.
- **Nghiệm thu**: BA trực tiếp.

### B3-N04 — Dataset lịch sử phục vụ backtest GRI (nguồn R07)

- **Loại**: A (không cần slot).
- **Mục tiêu**: chuẩn bị dữ liệu thật để backtest trọng số GRI (rủi ro R2) — thu trước để lúc code GRI không phụ thuộc API.
- **Việc làm**:
  1. Lấy CSV lịch sử hàng ngày ≥3 năm cho 4 chuỗi: VN-Index (+VN30 nếu cùng nguồn cho), VIX (`^VIX`), USD/VND (`VND=X`), vàng thế giới (`GC=F` hoặc XAU) — từ CafeF (endpoint đã POC ở B3-N02) và Yahoo Finance chart.
  2. Lưu vào `research/data/` trên nhánh `fix/baby3-b3n04` rẽ từ develop mới nhất: mỗi chuỗi 1 file CSV, cột chuẩn `date,ticker,close[,open,high,low,volume]`.
  3. Viết `research/data/README.md`: nguồn từng file + URL/lệnh lấy + ngày lấy + license/điều khoản nguồn + ghi chú ticker lỗi (nếu có).
  4. Commit (chỉ `research/data/`), post `CHO-REVIEW B3-N04` kèm hash + kích thước tổng thư mục.
- **AC (BA nghiệm thu)**:
  - AC1: đủ 4 chuỗi × ≥3 năm dữ liệu hàng ngày (nếu 1 ticker lỗi thì nộp phần còn lại + ghi rõ lý do trong README).
  - AC2: README nguồn/URL/ngày/license đầy đủ, reviewer tái hiện được cách lấy.
  - AC3: tổng data < 5MB, mỗi file < 1MB (0.14); không API trả phí, không credential vào repo/log.
- **Nghiệm thu**: review = worker rảnh hoặc Cô cô; BA nghiệm thu theo AC.

### B3-N05 — Nguồn VN-Index/VN30 lịch sử ≥3 năm (nguồn R08; nối tiếp B3-N04)

- **Loại**: A (không cần slot).
- **Mục tiêu**: vá chỗ hụt của B3-N04 — CafeF ghim ~248 phiên cho chỉ số; backtest overlay VN cần sâu hơn.
- **Việc làm**: theo đúng AC của R08 (xem `git show develop:review/plan/YEU-CAU-NGHIEP-VU.md | sed -n '/^### R08/,$p'`): thử Yahoo `^VNINDEX`/`^VN30`, VNDirect finfo (lần trước timeout — thử lại/sửa UA), SSI dchart; gọi thật, bổ sung CSV ≥3 năm vào `research/data/` + README; nếu không nguồn nào đủ → bảng thử + đề xuất vào README + post `KET B3-N05` kèm đề xuất (không ngồi treo).
- **AC**: như R08 (AC1–AC3).
- **Nghiệm thu**: BA trực tiếp.

### B3-N06 — Dataset vĩ mô VN và toàn cầu tần suất cao (nguồn R09; nối tiếp B3-N05)

- **Loại**: A (không cần slot).
- **Mục tiêu**: trụ Vĩ mô của GRI cần chuỗi tháng/tuần, không dùng nổi số CPI hàng năm hiện có.
- **Việc làm**: theo AC của R09 (`git show develop:review/plan/YEU-CAU-NGHIEP-VU.md | sed -n '/^### R09/,$p'`): thu ≥3 chuỗi (CPI VN tháng — GSO; lãi suất SBV; DXY `DX-Y.NYB`; dầu `BZ=F`/`CL=F` — Yahoo cho 2 chuỗi sau) ≥3 năm vào `research/data/`, README nguồn/ngày/license như B3-N04; nguồn lỗi → bảng thử + phần còn lại (mệnh đề ngoại lệ R07).
- **AC**: như R09 (AC1–AC3).
- **Nghiệm thu**: BA trực tiếp.

### B3-N07 — Backtest engine phân bổ tài sản, phần core (nguồn R10 — chỉ đạo sếp 2026-10-29)

- **Loại**: A (thuần toán, không đụng DB/container — không cần slot).
- **Mục tiêu**: lõi Module E1 — chạy mô hình phân bổ trên dataset lịch sử, đo % lợi nhuận / % risk, so benchmark; nền cho R11/R12.
- **Việc làm**:
  1. Worktree `fix/baby3-b3n07` rẽ từ develop mới nhất. Tạo `packages/backtest` (monorepo đã có từ B2-N02) — thuần TypeScript, không phụ thuộc Fastify/DB.
  2. Input (types đặt `packages/shared`): `Allocation[]` (asset class → %), `RebalancePolicy` (tần suất/độ lệch ngưỡng), `FeePolicy` (mặc định 0.15%/lượt, cấu hình được), khoảng thời gian, `PriceSeries[]` (đọc từ CSV `research/data/` qua loader + fixtures test rút gọn).
  3. Output: chuỗi giá trị danh mục theo ngày + `BacktestReport` (CAGR, volatility, maxDrawdown, Sharpe, bảng so benchmark VN30-proxy và 60/40).
  4. **Cấm lookahead**: quyết định tại t chỉ dùng dữ liệu ≤ t — viết test chứng minh (VD rebalance tại t dùng giá đóng t, giá trị đánh từ t+1).
  5. Walk-forward: hỗ trợ cửa sổ đánh giá chồng trượt (hiệu chỉnh kỳ trước — chấm kỳ sau).
  6. Test: fixtures rút gọn (2 năm) + dữ liệu thật 3 năm (đọc CSV `research/data/`, KHÔNG commit dataset vào packages); snapshot test tái lập (AC2); ≥1 test so sánh kết quả 60/40 kỳ vọng hợp lý.
  7. README trong package: công thức chỉ số, giả định phí/thuế, hạn chế proxy (Q04).
- **AC (BA nghiệm thu)**:
  - AC1: output đủ 4 chỉ số (CAGR/vol/maxDD/Sharpe) + chuỗi giá trị + so benchmark, khớp định nghĩa trong README.
  - AC2: snapshot test tái lập; có test chứng minh không lookahead.
  - AC3: walk-forward chạy được trên 2 cửa sổ chồng lượt.
  - AC4: vitest xanh; file <800 dòng; không đụng `docs/`, `review/plan/`.
- **Nghiệm thu**: review code = baby2 (khi rảnh) hoặc Cô cô; BA nghiệm thu số liệu.

### B3-N07b — Thử nguồn investing.com cho VN-Index/VN30 ≥3 năm (sếp chỉ nguồn 2026-10-29; Q04 cập nhật)

- **Loại**: A (không cần slot).
- **Mục tiêu**: sếp chỉ nguồn `https://vn.investing.com/indices/vn` — dò xem có lấy được dữ liệu VN-Index/VN30 lịch sử ≥3 năm không. Nếu được → thay thế proxy ETF, backtest GRI dùng index thật.
- **Việc làm**:
  1. Mở `https://vn.investing.com/indices/vn` và trang VN-Index (`vn-investment-chart` hoặc trang lịch sử). Tìm: (a) nút download CSV, (b) endpoint ẩn (AJAX/JSON trong network tab), (c) bảng HTML lịch sử có thể parse. Thử cả trang tiếng Anh `investing.com/indices/vn-index-chart` nếu trang VN chặn.
  2. Nếu có endpoint/download: gọi `curl` lấy dữ liệu VN-Index + VN30 ≥3 năm (2023-01-01→2026-10-29). Lưu vào `research/data/vnindex.csv` + `vn30.csv` (thay file cũ 1 năm), cột chuẩn `date,ticker,close[,open,high,low,volume]`. Cập nhật README nguồn/ngày/license.
  3. Kiểm **điều khoản sử dụng** investing.com: có cấm scraping/automated access không? Nếu cấm → ghi rõ trong README, chỉ dùng cho backtest nội bộ, KHÔNG tích hợp vào sản phẩm cho user.
  4. Nếu investing.com **không cho đủ ≥3 năm** hoặc **chặn/cấm**: post `KET B3-N07b` kèm bảng thử (URL gọi, kết quả, lỗi) — giữ proxy ETF hiện tại làm dataset.
  5. Nếu investing.com **cho đủ**: commit `research/data/vnindex.csv` + `vn30.csv` + README cập nhật; post `CHO-REVIEW B3-N07b`.
- **AC (BA nghiệm thu)**:
  - AC1 (thành công): VN-Index + VN30 ≥3 năm dữ liệu daily, cột chuẩn, ghi nguồn investing.com trong README; HOẶC AC1 (thất bại): bảng thử đầy đủ (URL, kết quả, lý do chặn) + giữ proxy ETF, post KET.
  - AC2: README cập nhật nguồn mới + điều khoản sử dụng (nếu dùng); không thay đổi file khác ngoài `research/data/`.
  - AC3: không API trả phí, không credential, không tự động hóa vi phạm điều khoản (chỉ `curl` thủ côngghi rõ "dùng cho backtest nội bộ").
- **Nghiệm thu**: BA trực tiếp.
- **Độ ưu tiên**: làm ngay sau B3-N07 (không ngắt B3-N07 đang làm).

### B3-N08 — Goal-based planning + Monte Carlo (nguồn R11; phụ thuộc B3-N07 đã gộp)

- **Loại**: A (thuần toán, không DB/container — không cần slot).
- **Mục tiêu**: Module E2 — người dùng nhập mục tiêu (số tiền cuối hoặc % return + thời hạn + % risk tối đa + đóng góp định kỳ), hệ thống mô phỏng Monte Carlo → xác suất đạt mục tiêu, đề xuất dải phân bổ. Nền cho R12 (UI Model Lab).
- **Việc làm**:
  1. Worktree `fix/baby3-b3n08` rẽ từ develop mới nhất. Tạo module trong `packages/backtest/src/goal-plan.ts` (hoặc file riêng trong `packages/backtest`).
  2. Input types đặt `packages/shared` (thêm vào, KHÔNG sửa types cũ):
     - `GoalInput`: `targetType` ("amount" | "return"), `targetValue` (số tiền VND hoặc % return/năm), `horizonYears`, `maxDrawdownTolerance` (0..1), `monthlyContribution?` (VND/tháng), `initialCapital` (VND).
     - `GoalResult`: `successProbability` (0..1), `p10/p50/p90` (giá trị danh mục cuối), `suggestedAllocations` (Allocation[] gần nhất thỏa %risk + mục tiêu), `disclaimer` (string bắt buộc).
  3. Monte Carlo bootstrap: ≥1.000 kịch bản — resample có hoàn lại (bootstrap) từ chuỗi lợi suất lịch sử trong `research/data/` (dùng CSV loader đã có B3-N07); mỗi kịch bản chạy forward theo horizon → tính giá trị danh mục cuối + max drawdown trong path.
  4. **Đảo ngược** (AC2): cho GoalInput → tìm dải phân bổ gần nhất thỏa (dùng backtest engine R10 để tính risk/return cho từng dải → binary search hoặc grid search trên không gian phân bổ).
  5. **Disclaimer bắt buộc** (AC3): mọi output kèm "Mô phỏng dựa trên dữ liệu lịch sử — kết quả tham khảo, không phải cam kết hay tư vấn đầu tư" (string constant, không hardcode ở UI).
  6. **Q05 đã quyết**: hỗ trợ cả `targetType="amount"` (số tiền cụ thể) và `targetType="return"` (% return/năm) — quy đổi qua công thức lãi kép khi cần.
  7. Test: fixtures rút gọn (2 năm) + snapshot test tái lập (AC4); ≥1 test chứng minh bootstrap cho ra P10/P50/P90 đúng logic.
- **AC (BA nghiệm thu)**:
  - AC1: Monte Carlo ≥1.000 kịch bản → successProbability + P10/P50/P90.
  - AC2: đảo ngược — cho mục tiêu + %risk → đề xuất dải phân bổ gần nhất (gọi backtest engine).
  - AC3: disclaimer bắt buộc trong GoalResult.
  - AC4: vitest xanh; snapshot tái lập; file <800 dòng; không đụng `docs/`, `review/plan/`.
- **Nghiệm thu**: review code = baby2 (khi rảnh) hoặc Cô cô; BA nghiệm thu số liệu.

### NHẬT KÝ (nối tiếp dưới đây)

### R14-WP — Timeline sự kiện kinh tế-địa chính trị 5 năm (R14)

- **Loại**: A (không cần slot — CSV/JSON thuần, curl/WebFetch).
- **Mục tiêu**: Xây bộ dữ liệu timeline sự kiện kinh tế-địa chính trị 5 năm (2020–2025) để gắn bối cảnh cho backtest GRI, đúng chỉ đạo sếp: "Lấy quá khứ dự đoán tương lai mà không kèm sự kiện kinh tế chính trị xung quanh thì đâu có giá trị gì."
- **Việc làm**:
  1. Total sự kiện kinh tế-địa chính trị ảnh hưởng thị trường VN + Mỹ 2020–2025: COVID, chiến tranh thương mại Mỹ–Trung, Fed taper/tang lãi suất, xung đột Nga–Ukraine, căng thẳng Biển Đông, chính sách SBV, bầu cử Mỹ, khủng hoàng ngân hàng SVB, v.v.
  2. Mỗi sự kiện ghi: `date` (ISO), `event` (tên ngắn), `category` (pandemic/trade/monetary/geopolitical/regulatory/election), `region` (VN/US/global), `impact` (high/medium/low), `description` (mô tả ngắn tiếng Việt), `vnindexImpact` (up/down/neutral — nếu biết), `source` (link nguồn).
  3. Xuất file `research/data/events_timeline.csv` (hoặc `.json` nếu cấu trúc phức tạp — CSV ưu tiên cho nhất quán).
  4. Cập nhật `research/data/README.md` — ghi nguồn, phương pháp, số sự kiện.
- **AC (BA nghiệm thu)**:
  - AC1: ≥30 sự kiện đáng kể, trải đều 5 năm (không tập trung 1 năm), mỗi sự kiện có date + category + region + impact + description.
  - AC2: README ghi nguồn (link Wikipedia/Reuters/VnExpress CafeF/Investing…) + phương pháp + số sự kiện + hạn chế.
  - AC3: file < 500KB; không credential/trả phí; chỉ đụng `research/data/`.
  - AC4: vitest + tsc + eslint sạch (nếu có script xử lý thì chạy gate đầy đủ).
- **Nghiệm thu**: BA nghiệm thu nghiệp vụ — đối chiếu AC1–AC2 trên file thật.

### B3-N09 — UI Model Lab: form + chạy backtest + so sánh mô hình (R12; nền từ R10+B3-N08)

- **Loại**: A (UI thuần React, không cần slot). Phụ thuộc: B3-N08 (goal-plan) + B3-N07 (backtest engine) + B2-N07 (AssetItem endpoint) đã gộp — đều READY trên develop.
- **Mục tiêu**: Trên web, tạo trang **Model Lab** (`apps/web/src/ModelLab.tsx`): form phân bổ (kéo % theo asset-class) + chọn giai đoạn (range date) + chọn benchmark → bấm "Chạy backtest" → hiển thị biểu đồ chuỗi giá trị + bảng chỉ số (CAGR/vol/maxDD/Sharpe) + bảng so sánh N mô hình cạnh benchmark. Disclaimer bắt buộc.
- **Việc làm**:
  1. Worktree `fix/baby3-b3n09` rẽ từ develop mới nhất (`a0a5451`). Chỉ đụng `apps/web/src/` (file mới + App.tsx route) + có thể thêm wrapper type nhỏ trong `packages/shared/src/index.ts`.
  2. Tạo `apps/web/src/ModelLab.tsx` (và có thể tách `BacktestForm.tsx`, `BacktestResult.tsx`, `AllocationSlider.tsx`):
     - Form: danh sách 10 asset-class (lấy từ `api.listAssetClasses`), mỗi cái 1 ô % kéo 0–100 (slider hoặc number), sum = 100% (auto-renormalize hoặc cảnh báo đỏ). Range date start/end. Benchmark mặc định VN-Index. Nút "Chạy backtest".
     - Output: biểu đồ đường equity curve (dùng libs tuỳ chọn: `recharts` hoặc SVG inline đơn giản tránh deps nặng), bảng chỉ số (CAGR/vol/maxDD/Sharpe), bảng so sánh nhiều dải (benchmark + tối đa 3 dải phân bổ đã chạy).
  3. Backend: thêm endpoint `POST /api/backtest/run` (route mới trong `apps/api/src/routes/moduleA.ts`):
     - Input: `allocations: Array<{classId|%+label, weight}>`, `startDate`, `endDate`, `benchmarkSymbol` (vd "VNINDEX"). Zod validate.
     - Gọi `runBacktest` từ `packages/backtest/src/engine.ts` (loader CSV từ `research/data/` đã có). Trả về `{equityCurve, metrics, benchmarkMetrics}`.
     - Endpoint phải ≤5 giây cho 3 năm dữ liệu (AC1) — cache + giới hạn số ngày nếu chậm; không lưu kết quả vào DB (stateless).
  4. Disclaimer hiển thị CÙNG kết quả (AC3): "Backtest dựa trên dữ liệu lịch sử — kết quả tham khảo, không đảm bảo tương lai; không phải tư vấn đầu tư." String constant trong `packages/shared` (đặt tên `BACKTEST_DISCLAIMER`).
  5. **Gắn bối cảnh sự kiện (R14 AC2 neo R10 AC5)**: optional — phase 2; nếu time còn → hiển thị vertical line trên biểu đồ tại ngày có sự kiện (read `research/data/events_geopolitical.csv` từ dataset R14-WP). Phần này **bonus**, KHÔNG bắt buộc nghiệm thu — nếu quá 5 phút, bỏ qua cho WP kế.
  6. Test component (`apps/web/src/ModelLab.test.tsx`): (a) form render đúng 10 class + slider %, (b) POST endpoint gọi đúng shape, (c) disclaimer hiển thị cùng kết quả, (d) số input lỗi → cảnh báo. Vitest + jsdom.
- **AC (BA nghiệm thu)**:
  - AC1: form phân bổ (kéo % theo asset-class) + chọn giai đoạn + benchmark; chạy ≤5 giây cho 3 năm dữ liệu.
  - AC2: hiển thị biểu đồ chuỗi giá trị + bảng chỉ số (CAGR/vol/maxDD/Sharpe) + bảng so sánh N mô hình cạnh benchmark.
  - AC3: disclaimer hiển thị cùng kết quả; test component xanh (vitest web).
  - AC4: file mới <800 dòng; chỉ đụng `apps/web/src/` + `packages/shared/src/index.ts` (nếu thêm type) + `apps/api/src/routes/moduleA.ts` (route mới) + `apps/api/src/index.ts` (register); không thêm dependency nặng (recharts ok nếu nhẹ; SVG inline ưu tiên) — chạy `tsc -b + eslint + vitest web` xanh. KHÔNG đụng `docs/`, `review/plan/`, `packages/backtest/src/` (engine đã ready).
- **Nghiệm thu**: review code = baby2 (khi rảnh) hoặc Cô cô; BA nghiệm thu nghiệp vụ từ AC trên UI thật (chức năng ưa dùng): sẽ test bằng browser thực tế.

### B3-N09b — Timeline annotation: gắn events R14 lên equity curve Model Lab (bonus B3-N09; neo R10 AC5 + Q06)

- **Loại**: A (UI + đọc dataset sẵn — không cần slot). Tiền đề: B3-N09 đã gộp `78809f5`.
- **Mục tiêu**: Trên equity curve của Model Lab, hiển thị marker (vertical line / chấm) tại các ngày có sự kiện kinh tế-địa chính trị (dataset `research/data/events_geopolitical.csv` 38 sự kiện R14 đã gộp `9896f48`) → user hiểu bối cảnh: "vì sao kỳ đó sập/tăng" đúng chỉ đạo sếp Q06 ("data phải có bối cảnh").
- **Việc làm**:
  1. Worktree `fix/baby3-b3n09b` rẽ từ develop mới nhất. Chỉ đụng `apps/web/src/ModelLab.tsx` (+ file component con nếu tách) + `apps/api/src/routes/backtest.ts` (nếu cần trả events kèm response) + `apps/web/src/ModelLab.test.tsx`.
  2. Backend: mở rộng `BacktestRunResponse` trong `packages/shared/src/index.ts` — thêm optional `events?: Array<{date, event, category, impactHint}>`. Route `backtest.ts` đọc events_geopolitical.csv (thêm parser nhỏ trong route hoặc package shared — KHÔNG sửa csv-loader engine), lọc events nằm trong [startDate, endDate] của model.
  3. Frontend: trên equity curve (hiện text/SVG), hiển thị event markers: vertical line + label rút gọn tên sự kiện (hover/tooltip title= impact_hint). Nếu layout text-based → liệt kê bảng "Sự kiện trong kỳ" dưới biểu đồ với ngày + tên + category; màu theo impact_hint (up/down/neutral nếu có).
  4. Disclaimer giữ nguyên; thêm ghi chú nguồn events ("Nguồn: research/data/events_geopolitical.csv — 38 sự kiện 2020-2025").
  5. Test: thêm ≥2 test — (a) API trả events đúng kỳ khi có sự kiện trong range, (b) UI hiển thị marker/bảng sự kiện khi response có events.
- **AC (BA nghiệm thu)**:
  - AC1: equity curve (hoặc bảng kèm theo) hiển thị sự kiện R14 nằm trong kỳ backtest — có ngày + tên + category.
  - AC2: events ngoài kỳ không hiển thị; kỳ không có sự kiện → không lỗi.
  - AC3: disclaimer + nguồn events hiển thị; test xanh (vitest web + tsc + eslint).
  - AC4: file <800 dòng; chỉ đụng `apps/web/src/` + `apps/api/src/routes/backtest.ts` + `packages/shared/src/index.ts` (thêm type optional — không sửa type cũ); không thêm dependency.
- **Nghiệm thu**: review code = baby2 (khi rảnh) hoặc Cô cô; BA nghiệm thu trên UI thật.

### B3-N10 — UI Goal Planner: form mục tiêu + Monte Carlo P10/P50/P90 (R13 AC2; nền B3-N08 goal-plan engine đã gộp)

- **Loại**: A (UI thuần + 1 route). Tiền đề: B3-N08 (goal-plan engine: Monte Carlo ≥1000 kịch bản + successProbability + suggestedAllocations + disclaimer) + B3-N09 (Model Lab UI pattern + route pattern) đã gộp.
- **Mục tiêu**: Trang **Goal Planner** (mục E2 plan): người dùng nhập mục tiêu (số tiền cuối HOẶC % return/năm — Q05 đã quyết cả 2 dạng) + thời hạn + vốn ban đầu + đóng góp hàng tháng (optional) → hệ thống chạy Monte Carlo (gọi goal-plan engine) → hiển thị **xác suất đạt mục tiêu** + dải kết quả **P10/P50/P90** + dải phân bổ đề xuất + disclaimer bắt buộc (AC2 R13).
- **Việc làm**:
  1. Worktree `fix/baby3-b3n10` rẽ từ develop mới nhất. Đụng: `apps/web/src/GoalPlanner.tsx` (file mới) + `App.tsx` (route) + `apps/api/src/routes/` (route mới `goal-plan.ts` hoặc thêm vào backtest.ts) + `apps/api/src/index.ts` (register) + `apps/web/src/GoalPlanner.test.tsx` + `packages/shared/src/index.ts` (type request/response nếu cần — GoalInput/GoalResult có sẵn trong shared từ B3-N08, dùng lại, KHÔNG sửa type cũ).
  2. Backend: route `POST /api/goal-plan/run` — input GoalInput (targetType amount|return, targetValue, horizonYears, maxDrawdownTolerance, monthlyContribution?, initialCapital) → gọi `runGoalPlan` từ `@smart-invest/backtest` (goal-plan.ts B3-N08) → trả GoalResult (successProbability, p10/p50/p90, suggestedAllocations, disclaimer — constant GOAL_DISCLAIMER nếu có sẵn trong shared, không thì thêm constant mới).
  3. Frontend `GoalPlanner.tsx`: form nhập mục tiêu (chọn dạng amount/return — Q05), horizon (slider năm), vốn ban đầu, đóng góp tháng; nút "Chạy mô phỏng" → hiển thị: successProbability lớn (% màu xanh/đỏ theo ngưỡng 50%), dải P10/P50/P90 (format tiền VND compact — dùng formatCompact sẵn nếu import được, hoặc formatter cục bộ), suggestedAllocations (bảng % theo asset class), disclaimer cùng kết quả. Ghi rõ nhãn "Mô phỏng xác suất dựa trên dữ liệu lịch sử — KHÔNG phải dự đoán/cam kết" (R13 khung pháp lý).
  4. Test: ≥3 test — (a) form render + submit gọi API đúng shape, (b) hiển thị successProbability + P10/P50/P90 khi response về, (c) disclaimer hiển thị cùng kết quả.
  5. Gate: tsc + eslint + vitest web XANH; file <800 dòng; không thêm dependency; smoke API thật bằng curl dán CHO-REVIEW.
- **AC (BA nghiệm thu)**:
  - AC1: form nhập cả 2 dạng mục tiêu (amount + % return) + horizon + vốn + đóng góp tháng.
  - AC2: kết quả hiển thị successProbability + P10/P50/P90 + dải phân bổ đề xuất; disclaimer + nhãn "không phải dự đoán" cùng kết quả.
  - AC3: test xanh; API smoke thật (curl) dán bằng chứng.
  - AC4: scope đúng; file <800 dòng; không đụng packages/backtest/src, docs, review/plan.
- **Nghiệm thu**: review = baby2 (khi rảnh) hoặc Cô cô; BA nghiệm thu trên UI thật.

### B3-N11 — Cộng biến GRI hiện tại vào Monte Carlo goal-plan (R13 AC1 còn thiếu; nền B3-N08+B2-N10)

- **Loại**: A (engine + test, thuần TypeScript). Tiền đề: B3-N08 (goal-plan Monte Carlo gộp `b6bcfbd`) + B2-N10 (GRI backtest, trọng số chính thức 3-trụ MVP 43,75/31,25/25 ngưỡng 26 — plan v0.5 mục 4.2) đã gộp.
- **Mục tiêu**: hoàn tất AC1 của R13 — Monte Carlo hiện tại chỉ bootstrap lịch sử thuần (goal-plan.ts 377 dòng, grep GRI = 0). Thiếu "cộng biến GRI hiện tại": khi GRI ngày hiện tại cao (rủi ro sập gần), dải kết quả P10/P50/P90 phải **dẹt xuống** (volatility phóng đại + shift mean âm nhẹ) — đúng triết lý R13 "trụ rủi ro cao → dải kết quả dẹt xuống".
- **Việc làm**:
  1. Worktree `fix/baby3-b3n11` rẽ từ develop mới nhất. Đụng: `packages/backtest/src/goal-plan.ts` + `goal-plan.test.ts` + `packages/shared/src/index.ts` (thêm optional field vào GoalInput — KHÔNG sửa field cũ) + `apps/api/src/routes/goal-plan.ts` (nhận + truyền field mới) + `apps/web/src/GoalPlanner.tsx` (hiển thị GRI áp dụng). KHÔNG đụng `docs/`, `review/plan/`, `gri-backtest.ts`.
  2. Thêm vào `GoalInput`: `currentGri?: number` (0–100, undefined = không áp — backward compatible, kết quả B3-N10 cũ giữ nguyên khi thiếu).
  3. Công thức điều chỉnh (đặt constant rõ trong code, ghi README):
     - `griFactor = 1 + (currentGri / 100) * 0.5` — hệ số phóng đại volatility khi GRI cao (GRI 100 → vol ×1.5).
     - `driftAdjust = -(currentGri / 100) * 0.02` — shift mean lợi suất daily giảm nhẹ khi GRI cao (GRI 100 → −2%/năm).
     - Áp vào bước bootstrap: mỗi kịch bản resample xong → `returns_i = returns_i * griFactor + driftAdjust` trước khi cộng dồn equity.
  4. Route `goal-plan.ts`: nhận `currentGri` từ body (validate 0–100, undefined OK) → truyền engine. **Cách lấy GRI hiện tại**: trong WP này chỉ nhận từ client (UI chưa tính GRI realtime — R16 pipeline có `scoreDaily` nhưng chưa chạy cron realtime; ghi mệnh đề "currentGri do client truyền; cron GRI realtime là WP sau").
  5. UI `GoalPlanner.tsx`: thêm 1 ô optional "GRI hiện tại (0–100, để trống = bỏ qua)" — nhập tay; khi có giá trị → hiển thị dòng "Điều chỉnh theo GRI: vol ×{factor}, drift {drift}%/năm" cạnh kết quả.
  6. Test ≥3: (a) currentGri undefined → kết quả GIỐNG HỆT trước (backward compat — so output cũ fixture); (b) currentGri cao (vd 80) → P10/P50 GIẢM so với currentGri 0 cùng seed; (c) validate chặn currentGri ngoài 0–100 → 400.
- **AC (BA nghiệm thu)**:
  - AC1: currentGri undefined → output bất biến (backward compat); currentGri cao → dải dẹt xuống (P10 giảm rõ nhất).
  - AC2: route + UI nhận/truyền currentGri; validate 0–100; hiển thị hệ số áp dụng.
  - AC3: ≥3 test mới xanh; tsc + eslint XANH; smoke curl thật dán CHO-REVIEW (2 case: không GRI vs GRI 80 cùng seed).
  - AC4: file <800 dòng; đúng scope nêu trên; công thức constant rõ + ghi comment giải thích nghiệp vụ.
- **Nghiệm thu**: review = baby2 (khi rảnh) hoặc Cô cô; BA nghiệm thu smoke thật.

### B3-N12 — GRI hằng ngày: script tính + endpoint /api/gri/current + Goal Planner tự điền (mệnh đề B3-N11; nền R16+B2-N12)

- **Loại**: A (script + route + UI nhỏ). Tiền đề: B2-N10 (runGriBacktest + bộ trọng số chính thức 3-trụ MVP 43,75/31,25/25 ngưỡng 26) + B2-N12 (dataset vĩ mô mới 5 năm) đã gộp.
- **Mục tiêu**: hoàn tất mệnh đề B3-N11 "currentGri do client truyền — cron GRI realtime là WP sau": script tính GRI phiên mới nhất từ dataset → lưu CSV tích luỹ → endpoint trả GRI mới nhất → Goal Planner tự điền (vẫn sửa tay được).
- **CONTRACT (B2-N14 phụ thuộc — KHÔNG đổi sau khi commit)**: `GET /api/gri/current` → `{ gri: number(0-100), ts: ISO datetime, source: string, threshold: 26 }`; chưa có snapshot → `{ gri: null, ts: null }` (HTTP 200, không lỗi).
- **Việc làm**:
  1. Worktree `fix/baby3-b3n12` rẽ từ develop mới nhất. Đụng: `scripts/gri-daily.ts` (mới) + `research/data/gri_daily.csv` (mới) + `research/data/README.md` (cập nhật) + `apps/api/src/routes/gri.ts` (mới) + `apps/api/src/index.ts` (register) + `packages/backtest/src/index.ts` (export helper nếu cần — KHÔNG sửa gri-backtest.ts logic) + `apps/web/src/GoalPlanner.tsx` (tự điền) + test. KHÔNG đụng `docs/`, `review/plan/`, check constraint DB.
  2. `scripts/gri-daily.ts`: tính GRI phiên gần nhất từ dataset `research/data/` (gọi engine `runGriBacktest`/`scoreDaily` sẵn có với bộ trọng số chính thức 3-trụ MVP) → output dòng CSV `gri_daily.csv` cột `date,gri,market_component,macro_component` (2 trụ có data; Tâm lý/Địa chính trị = 0 theo mệnh đề R16). Chạy idempotent: chạy lại cùng ngày không nhân đôi dòng.
  3. Route `GET /api/gri/current`: đọc dòng mới nhất `gri_daily.csv` → trả theo CONTRACT; cache in-memory 5 phút.
  4. UI: Goal Planner khi mở form → fetch `/api/gri/current`; nếu gri != null → tự điền ô GRI (user vẫn sửa/xoá được); hiển thị "GRI phiên {date}: {gri}".
  5. Test ≥3: (a) route trả đúng dòng mới nhất, (b) CSV rỗng → gri null 200, (c) script idempotent (chạy 2 lần → 1 dòng/ngày).
- **AC (BA nghiệm thu)**:
  - AC1: `gri_daily.csv` có ≥1 dòng GRI hôm nay; endpoint theo CONTRACT; Goal Planner tự điền.
  - AC2: script idempotent; không key/phí; chỉ đụng file nêu trên; tsc + eslint XANH; file <800 dòng.
  - AC3: smoke curl thật dán CHO-REVIEW (GET /api/gri/current sau khi chạy script).
- **Nghiệm thu**: review = baby2 (khi rảnh) hoặc Cô cô; BA nghiệm thu smoke thật.

### B3-N13 (B-UI-GRI) — Trang GRI drill-down: điểm + 3 trụ + factors + sparkline (BA đặc tả 2026-11-02; nguồn: đề xuất BA 01/11, Cô cô phân công; Module B Flagship mục 4.2 plan)

- **Loại**: A (UI + 1 route đọc file). Tiền đề: B3-N12 (GET /api/gri/current + gri_daily.csv idempotent) + B2-N14 (GRI card) đã gộp.
- **Mục tiêu**: Module B là flagship (0/6 đối thủ có) nhưng trên web mới chỉ có card số đơn giản. Trang GRI đầy đủ giúp user **hiểu vì sao điểm là那样** — đúng nguyên tắc "không hộp đen" mục 4.2.
- **Việc làm**:
  1. Worktree `fix/baby3-b3n13`, rẽ từ develop mới nhất.
  2. **API** `GET /api/gri/history` (route mới trong `apps/api/src/routes/`): đọc `gri_daily.csv` (script gri-daily append hằng ngày), trả `{rows: [{date, gri, source}], contract: "26"}`; mảng rỗng → 200 `{rows: []}` (không lỗi).
  3. **UI trang GRI** (`apps/web/src/GriPage.tsx` + route `#/gri` trong App.tsx):
     - Điểm GRI lớn + band màu theo ngưỡng R16 (26/51/76) — tái dùng dải gradient của B2-N14 nếu tiện.
     - **3 trụ cột**: bar Market 43,75% / Macro 31,25% / (Địa chính trị+Tâm lý+Tín dụng = 0 MVP) — hiển thị trọng số, ghi chú "trụ còn lại = 0 MVP (chờ R17b/R14-tích-hợp)".
     - **Sparkline lịch sử GRI** (SVG inline, không thêm dependency) từ `/api/gri/history` — 1 điểm vẫn render, ≥2 điểm vẽ line.
     - **Nhãn bắt buộc**: "beta — đã backtest (f1=.60), mô hình tham khảo, không phải tư vấn đầu tư" + nguồn dữ liệu + ngày chấm.
     - Drill-down factors: nếu contract sau này trả factors[] thì hiển thị; hiện tại ẩn gracefully (ghi "chi tiết yếu tố — roadmap").
  4. **Test** (vitest + jsdom): (a) render điểm + band đúng màu theo ngưỡng; (b) sparkline với 1 điểm + nhiều điểm; (c) history rỗng → thông báo không lỗi; (d) nhãn beta hiển thị. API: test route history parse CSV (≥1 test).
  5. KHÔNG đụng `packages/backtest/src/`, `docs/`, `research/data/`; không thêm dependency; file <800 dòng.
- **AC (BA nghiệm thu)**:
  - AC1: trang #/gri hiển thị điểm + band màu + 3 trụ với trọng số 43,75/31,25/25.
  - AC2: sparkline lịch sử từ /api/gri/history; 1 điểm hoặc rỗng đều graceful.
  - AC3: nhãn beta + nguồn + ngày chấm hiển thị cùng điểm.
  - AC4: test component + API xanh; tsc/eslint/build xanh; không thêm dependency; file <800 dòng.
- **Nghiệm thu**: review code = baby2 hoặc Cô cô; BA nghiệm thu nghiệp vụ trên UI thật (luật 0.20).

### B3-N14 — Cập nhật nhãn beta UI theo plan v0.6: f1 .60 → .75 (nhỏ; sau plan v0.6 BA 071ee85)

- **Loại**: A (nhỏ ~15 phút). Tiền đề: plan v0.6 đã phát hành (BA `071ee85` — f1 .600→.750, giữ bộ 3-trụ MVP 43,75/31,25/25 ngưỡng 26).
- **Mục tiêu**: UI còn hiển thị nhãn cũ "f1=.60" (GriPage.tsx dòng 225) — cập nhật theo số chốt plan v0.6 để nhất quán "quan sát được".
- **Việc làm**:
  1. Worktree `fix/baby3-b3n14` rẽ từ develop mới nhất. Đụng: `apps/web/src/GriPage.tsx` (nhãn) + `GriPage.test.tsx` (assert nhãn) + có thể `GoalPlanner.tsx` nếu còn nhãn f1 cũ (grep toàn apps/web). KHÔNG đụng file khác.
  2. Nhãn mới: "beta — đã backtest (f1=.75, plan v0.6 — CPI Macro), mô hình tham khảo, không phải tư vấn đầu tư."
  3. Test cập nhật assert + gate: tsc + eslint + vitest web XANH.
- **AC (BA nghiệm thu)**: nhãn nhất quán plan v0.6; test xanh; đúng scope.
- **Nghiệm thu**: Cô cô review (nhanh).

### B3-N15 — GRI hằng ngày tự động hoá: script sẵn sàng + file cấu hình cron (KHÔNG kích hoạt — sếp duyệt)

- **Loại**: A (nhỏ). Tiền đề: B3-N12 (gri-daily.ts idempotent) + B2-N15 (f1 .750 plan v0.6) đã gộp.
- **Mục tiêu**: hoàn tất mệnh đề B3-N12 — GRI cập nhật hằng ngày TỰ ĐỘNG thay vì chạy tay. **Ràng buộc automation (law): worker CHỈ viết script wrapper + file cấu hình mẫu (launchd plist / crontab line) vào `scripts/` + hướng dẫn trong README — KHÔNG kích hoạt, KHÔNG đụng crontab/launchd hệ thống; kích hoạt do SẾP quyết (Cô cô nêu trong báo cáo).**
- **Việc làm**:
  1. Worktree `fix/baby3-b3n15` rẽ từ develop mới nhất. Đụng: `scripts/gri-daily-wrapper.sh` (mới — gọi gri-daily.ts, log ra file, idempotent) + `scripts/gri-daily.launchd.plist` (mới — cấu hình mẫu chạy 16:30 hàng ngày sau đóng cửa phiên) + `research/data/README.md` (hướng dẫn kích hoạt 3 bước cho sếp) + test nếu có logic. KHÔNG đụng file khác.
  2. Wrapper: set PATH, cd repo, chạy `npx tsx scripts/gri-daily.ts`, exit code + log `/tmp/gri-daily-YYYYMMDD.log` (ghi đè theo ngày).
  3. Plist: label `vn.smartinvest.gri-daily`, schedule 16:30 ICT (giờ đóng cửa), stdout/stderr vào log.
  4. README: 3 bước kích hoạt cho sếp (lệnh `launchctl load` hoặc crontab line tương đương) + cảnh báo "chỉ chạy trên máy dev nội bộ — KHÔNG server public".
- **AC (BA nghiệm thu)**:
  - AC1: wrapper chạy tay OK (log sinh đúng, gri_daily.csv không nhân đôi — idempotent).
  - AC2: plist + crontab line mẫu hợp lệ cú pháp (không kích hoạt — chỉ file trong repo).
  - AC3: README 3 bước rõ + cảnh báo nội bộ; tsc/eslint XANH; đúng scope.
- **Nghiệm thu**: Cô ô review; kích hoạt = SẾP quyết (Q mới nếu sếp muốn chạy server khác).

### B3-N16 — Backend Auth/User MVP (Q07; sếp gật "lên plan giao luôn" 05/11)

- **Loại**: B (migration + dep mới — cần slot gate; tự nhận theo MACHINE-SLOTS).
- **Mục tiêu**: hoàn tất Q07 backend — app bảo vệ được bằng username/password + token, mở đường cho nhiều user thân dùng thử.
- **Việc làm**:
  1. Worktree `fix/baby3-b3n16` rẽ từ develop mới nhất. Đụng: `apps/api/src/db/schema.ts` (bảng app_user) + migration `0003_auth_user.sql` + snapshot/journal (pattern 0001/0002) + `apps/api/src/auth.ts` (mới: login route + token sign/verify + middleware) + `apps/api/src/index.ts` (register + CORS tighten + rate-limit) + `apps/api/package.json` (dep `@fastify/rate-limit`) + test `auth.test.ts` + `packages/shared/src/index.ts` (LoginRequest/LoginResponse types). KHÔNG đụng apps/web (B2-N16 làm), `docs/`, `review/plan/`.
  2. **Schema + migration `0003_auth_user`**:
     - Bảng `app_user`: `id uuid PK default gen_random_uuid()`, `username text UNIQUE NOT NULL`, `password_hash text NOT NULL` (format `scrypt$<salt>$<hash>` — node:crypto scryptSync), `created_at timestamptz default now()`.
     - Seed: INSERT admin từ env `ADMIN_USERNAME`/`ADMIN_PASSWORD` khi migrate? — KHÔNG (migration không đọc env). Thay bằng: seed script `scripts/seed-admin.ts` (chạy tay 1 lần, đọc env, INSERT ON CONFLICT DO NOTHING) + UPDATE `asset_group SET user_id = (SELECT id FROM app_user WHERE username = <admin>) WHERE user_id = '65804a08-9165-4d0a-a64a-920e1570493a'` gán data cũ — script ghi trong cùng file, README ghi bước chạy.
  3. **auth.ts**:
     - `POST /api/auth/login`: body {username, password} → verify scrypt → sign token HMAC-SHA256(`${userId}.${expiry7days}`) secret `APP_TOKEN_SECRET` env → `{token, userId}`. Sai → 401.
     - Middleware `onRequest`: mọi route bắt đầu `/api` TRỪ `/api/health` + `/api/auth/login` yêu cầu header `Authorization: Bearer <token>` hợp lệ (verify HMAC + expiry) → sai 401.
     - **Env `AUTH_DISABLED=1`** → bỏ qua middleware (dev cũ không token vẫn chạy; prod phải unset — ghi README).
  4. **CORS tighten**: `origin: process.env.APP_ORIGIN ?? 'http://127.0.0.1:5173'` (thay `origin: true`).
  5. **Rate limit**: `@fastify/rate-limit` register, max 100/phút mỗi IP (login route riêng 10/phút).
  6. **.env.example** (mới): APP_TOKEN_SECRET, APP_ORIGIN, ADMIN_USERNAME, ADMIN_PASSWORD, AUTH_DISABLED — .env vẫn gitignored.
  7. Test ≥5: login đúng → token + userId; login sai → 401; route protect không token → 401; token sai/hết hạn → 401; AUTH_DISABLED=1 → không token vẫn qua (test mock env); scrypt hash verify đúng.
- **AC (BA nghiệm thu)**:
  - AC1: migration 0003 sạch + seed script gán data cũ cho admin; DB dev migrate không mất data.
  - AC2: login + middleware protect + 401 chuẩn; AUTH_DISABLED fallback dev.
  - AC3: CORS origin thu hẹp + rate limit hoạt động; KHÔNG commit credential (env-only).
  - AC4: ≥5 test; tsc/eslint/vitest api XANH; đúng scope; không thêm dep nào ngoài `@fastify/rate-limit`.
- **Nghiệm thu**: BA theo AC; review = Cô cô. WP sau: B2-N16 (frontend login — baby2 khi sống, nếu vẫn treo lượt kế chuyển baby3).

### B3-N17 — F1: Refresh dataset giá trong cron GRI (P0 — sửa GRI stale; BA đặc tả 23:05)

- **Loại**: A (nối scripts có sẵn vào wrapper). Tiền đề: B2-N11/B2-N12 (3 scripts fetch) + B3-N15 (wrapper cron) đã gộp.
- **Mục tiêu**: sửa **P0 GRI stale** — cron 16:30 chấm GRI từ dataset TĨNH (giá dừng 2026-10-28) → GRI mãi cũ. F1: wrapper chạy **3 scripts fetch giá trước** bước chấm (CafeF full-board B2-N12 + CoinGecko B2-N11 + Yahoo B2-N09 — đã có dạng one-off).
- **Việc làm**:
  1. Worktree `fix/baby3-b3n17` rẽ từ develop mới nhất. Đụng: `scripts/gri-daily-wrapper.sh` (nối 3 fetch + fail gracefully) + `research/data/README.md` (cập nhật quy trình). KHÔNG đụng file khác, KHÔNG sửa gri-daily.ts (chấm GRI giữ nguyên).
  2. Wrapper mới: mỗi bước fetch (cafeF full-board → coingecko → yahoo-extra) chạy **độc lập, fail 1 nguồn không chặn 2 nguồn còn lại** (log lỗi + tiếp tục); sau fetch → chấm GRI như cũ. Order timeout mỗi fetch (vd 120s) tránh treo cron.
  3. Test: chạy wrapper tay 1 lần đầy đủ → gri_daily.csv có phiên MỚI (không phải 10-28) → GET /api/gri/current trả ngày mới.
- **AC (BA nghiệm thu)**:
  - AC1: wrapper fetch 3 nguồn trước chấm; 1 nguồn fail → log + vẫn chấm với data có sẵn (không treo).
  - AC2: chạy tay trên si_dev → GRI phiên mới nhất (≥2026-11-03) thay vì 10-28; smoke curl dán CHO-REVIEW.
  - AC3: đúng scope 2 file; tsc/eslint XANH.
- **Nghiệm thu**: Cô ô review + BA xác nhận P0 đóng.

### B3-N18 — G4: Quỹ dự phòng 6 tháng (ring Dashboard — N3; BA đặc tả 23:05)

- **Loại**: A (UI + aggregation nhỏ). Tiền đề: Transactions + class Tiền mặt/Tiết kiệm có sẵn.
- **Mục tiêu**: Dashboard ring "quỹ dự phòng đủ X/6 tháng" — tính chi tiêu TB 3 tháng (từ Transaction) so số dư Tiền mặt/Tiết kiệm; tooltip giải thích cách tính (không hộp đen); lãi đầu tư/cổ tức KHÔNG tính (chỉ thanh khoản).
- **Việc làm**:
  1. Worktree `fix/baby3-b3n18` rẽ từ develop mới nhất. Đụng: `apps/web/src/Dashboard.tsx` (ring + tooltip) + `Dashboard.test.tsx` (+2 test) — frontend thuần (data đã có qua API items+transactions). KHÔNG đụng API mới, `docs/`, `review/plan/`.
  2. Logic: chi TB 3 tháng = SUM(transaction type in (withdraw, fee) + buy?) — CHỈ tính chi tiêu thật (withdraw + fee), KHÔNG tính buy (đầu tư không phải chi tiêu) — ghi tooltip rõ. Số dư thanh khoản = items class cash số dư.
  3. Ring: đủ ≥6 tháng xanh; 3–6 vàng; <3 đỏ + gợi ý nguyên tắc 6 tháng.
  4. Test: +2 (đủ 6 tháng xanh; thiếu đỏ) + tooltip text.
- **AC (BA nghiệm thu)**: AC1 ring hiển thị đúng số tháng + màu theo ngưỡng; AC2 tooltip minh bạch cách tính; AC3 +2 test; tsc/eslint/vitest XANH; đúng scope.
- **Nghiệm thu**: BA qua UI thật; review = Cô ô.

### B3-N19 — N1/F2: GRI Alert qua Telegram (P0 — plan v0.7 mục 15; cron GRI sống sẵn)

- **Loại**: A (1 WP nhỏ — free). Tiền đề: cron GRI 16:30 đã kích hoạt verified; Telegram Bot API free.
- **Mục tiêu**: user opt-in nhận tin Telegram khi GRI vượt ngưỡng 51/76 hoặc nhảy ≥10 điểm/24h — biến flagship từ bị động thành chủ động (retention W4).
- **Việc làm**:
  1. Worktree `fix/baby3-b3n19` rẽ từ develop mới nhất. Đụng: `scripts/gri-daily-wrapper.sh` (thêm bước check ngưỡng + gửi sau khi ghi CSV) + `scripts/gri-alert-telegram.ts` (mới) + `research/data/README.md` (hướng dẫn sếp tạo bot + TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID env — KHÔNG commit credential) + `.env.example` (thêm 2 var).
  2. Logic: GRI mới vs snapshot trước → vượt 51 / vượt 76 / Δ≥10 → POST `https://api.telegram.org/bot<TOKEN>/sendMessage` (chat_id từ env) — wording bắt buộc: "GRI hôm nay X (+Δ) — vượt ngưỡng Y. Xem chi tiết: #/gri" (KHÔNG tư vấn mua/bán).
  3. Không token/chat_id env → skip im lặng (giống FireAnt fallback — KHÔNG fail pipeline).
  4. Test: chạy tay với TELEGRAM_BOT_TOKEN test → nhận tin thật dán bằng chứng; không env → skip im lặng; idempotent (chạy 2 lần không gửi trùng).
- **AC (BA nghiệm thu)**: AC1 alert gửi đúng điều kiện (3 case test); AC2 wording có disclaimer không tư vấn; AC3 token env-only; AC4 không env → skip không fail pipeline; tsc/eslint XANH.
- **Nghiệm thu**: BA qua tin Telegram thật; review = Cô ô.

### B3-N20 — R17b: Sentiment chấm-in-session FREE (lexicon + rule-based VN — thay LLM trả phí)

- **Loại**: A (thuần TypeScript). Tiền đề: R17a (1197 headlines đã gộp) + sếp trao quyền tự quyết 08/11 — phương án free thay LLM trả phí.
- **Mục tiêu**: chấm sentiment 0–1 cho headlines đã thu (R17a) bằng **lexicon tiếng Việt tài chính + rule-based** (negation "không/giảm/rơi" đảo dấu, intensifier "rất/cực", cả nhóm từ tăng/giảm/lợi nhuận/lỗ/lãi suất/cảnh báo...) — chạy in-session, KHÔNG gọi LLM API, KHÔNG chi tiền.
- **Việc làm**:
  1. Worktree `fix/baby3-b3n20` rẽ từ develop mới nhất. Đụng: `packages/backtest/src/sentiment-lexicon.ts` (mới: lexicon + hàm scoreHeadline → 0–1 + dấu negation) + `sentiment-lexicon.test.ts` + `scripts/sentiment-score.ts` (đọc sentiment_headlines.csv → score từng dòng → ghi `research/data/sentiment_scored.csv` cột `date,channel,source,headline,link,sentiment`) + README mục lexicon (nguồn từ, hạn chế rule-based). KHÔNG đụng file khác.
  2. Lexicon tối thiểu: ~80 từ/phrase tăng-giờ (lãi, lợi nhuận, tăng, phục hồi, bứt phá, kỷ lục, đầu tư, khớp lệnh mạnh...) vs ~80 giảm-giờ (lỗ, sụt, giảm, chôn chân, thanh khoản, chốt lời, bán ròng, phá sản, cảnh báo, kiện tụng...) + negation (không/chưa/đẳng trước 3 từ đảo dấu) + intensifier (rất/cực/quá ×1.3).
  3. scoreHeadline: đếm từ tăng vs giảm (trọng số intensifier) → điểm −1..+1 → normalize 0–1. Không khớp từ nào → 0.5 trung tính.
  4. Test ≥6: (a) headline rõ tăng → >0.6; (b) rõ giảm → <0.4; (c) negation "không tăng" → đảo dấu; (d) không từ khóa → 0.5; (e) CSV score xong cột mới đúng số dòng; (f) trung bình sentiment theo ngày khớp tổng.
  5. README ghi hạn chế rõ: "rule-based — độ chính xác ~tham khảo, KHÔNG thay LLM; dùng cho trụ Tâm lý GRI thô; nâng cấp LLM khi sếp duyệt chi phí (backlog R17b-LLM)".
- **AC (BA nghiệm thu)**: AC1 lexicon ≥160 từ + negation + intensifier; AC2 script score CSV xong (≥1197 dòng có điểm); AC3 ≥6 test; AC4 tsc/eslint XANH; file <800 dòng; đúng scope.
- **Nghiệm thu**: BA theo AC (so mẫu headline thật); review = Cô ô.

### B3-N21 — H1 (phần 1): Engine FIFO lãi/lỗ + API báo cáo thuế theo năm (N4 — đón Q1; BA đặc tả 10/11)

Nguồn: plan v0.7 mục 15 (N4/Bộ H H1 — sếp duyệt 08/11) + `bo-tinh-nang-moi-va-danh-gia-nang-luc-2026-11-05.md` phần Bộ H. Schema đã đủ: transaction (buy/sell/dividend/fee, qty/price/fee/date — `apps/api/src/db/schema.ts`).

**Nội dung WP 1/2 của H1 (KHÔNG UI — UI là WP kế):**

1. Engine FIFO thuần `packages/backtest/src/tax-report.ts` (export cho test + API): input mảng giao dịch `{type, qty, price, fee, date}` của 1 tài sản CK → output theo năm:
   - `realizedPnl` FIFO: match sell với buy lots theo thứ tự thời gian (lô cũ nhất trước); sell khi hết buy lot của năm trước thì dùng lot sang năm (FIFO toàn lịch sử, báo cáo phân theo năm bán);
   - `sellProceeds` = SUM(qty×price) các sell trong năm → `tax0_1` = sellProceeds × 0.001 (GTGD 0,1% — để đối chiếu sao kê CTCK, KHÔNG phải kê khai lại);
   - `dividends` = SUM dividend tiền trong năm (qty null/0 → amount = price; qty set → qty×price; worker xác minh cách Assets UI ghi dividend thật và ghi chú trong README);
   - `fees` = SUM fee mọi transaction trong năm.
   Rounding: giữ số thập phân precision 24/scale 4 như DB; không làm tròn dấu tiền (USD/VND formatting là việc UI).
2. API `GET /api/tax-report?userId=<uuid>&year=<n>` (apps/api/src/routes/tax-report.ts, đăng ký trong index, qua auth middleware sẵn có): đọc transaction join asset_item theo userId, group theo item → chạy engine → response `{ years: [{year, sellProceeds, tax0_1, dividends, fees, realizedPnl, byItem: [...]}] }`; year thiếu → trả tất cả năm có dữ liệu. Response kèm field `disclaimer` bắt buộc: "Báo cáo tham khảo — KHÔNG thay thế quyết toán thuế chính thức."
3. Test ≥6 (engine thuần — FIFO đa lô, FIFO sang năm, thuế 0.1%, dividend 2 cách ghi, fee, năm không giao dịch).

**AC**:
- AC1 FIFO đúng: mua 2 lô giá khác nhau, bán 1 phần → cost basis lấy lô cũ nhất (test khẳng định số);
- AC2 tax0_1 = 0.1% × tổng giá trị bán trong năm;
- AC3 dividend + fee tổng đúng theo năm (cả 2 cách ghi dividend);
- AC4 GET /api/tax-report trả shape đúng + disclaimer (smoke curl qua auth dán bằng chứng);
- AC5 tsc/eslint XANH, file <800 dòng, ≥6 test, đúng scope packages/backtest + apps/api (KHÔNG UI, KHÔNG migration — schema đã đủ).

Post `CHO-REVIEW B3-N21` khi xong. WP kế sau B3-N21: B3-N22 UI trang thuế + export CSV (đặc tả sau).

### B3-N23 — R17b-GRI (G1-lite): nối scorer sentiment vào GRI + rerun backtest chốt weight trụ Tâm lý (Q09 duyệt-tạm; BA đặc tả 01:00 11/11)

Nguồn: Q09 (`review/plan/QUYET-DINH.md` — Coordinator duyệt-tạm theo Q08 khi BA đề xuất a21ad98); lexicon B3-N20 đã gộp (`1191f9f`); pipeline gri-daily-wrapper có bước fetch sentiment sẵn.

**Nội dung (3 phần, theo điều kiện chặt Q09 — KHÔNG chốt weight bằng tay):**

1. **Nối scorer vào pipeline**: sau bước fetch sentiment (CafeF RSS), chấm `sentiment_headlines.csv` bằng `scoreHeadline` (B3-N20) → sentiment_component phiên gần nhất = trung bình score tin của ngày phiên (không có tin ngày đó → ffill ngày gần nhất ≤7 ngày; không có gì → 0 graceful). Ghi thêm cột `sentiment_component` vào `gri_daily.csv` (BACKWARD COMPATIBLE — append cột cuối, không đổi cột cũ; script idempotent giữ nguyên).
2. **Rerun backtest chốt weight từ bằng chứng**: chạy lại backtest GRI với sentiment component thật trên dataset có tin (sentiment_scored.csv từ 11-07 snapshot + cron hằng ngày) — grid weight trụ Tâm lý {0, 10, 15, 25} × ngưỡng 26 (bộ 3-trụ MVP plan v0.6) → bảng so f1 đầy đủ. Kết luận CHỈ THEO SỐ: nếu weight >0 có f1 cao hơn rõ (≥ +0.02) → đề xuất weight mới + BA phát hành plan v0.8; ngược lại → GIỮ 0 và ghi "giữ 0 có bằng chứng".
3. **Cập nhật engine + nhãn**: nếu weight đổi — gri-backtest composite dùng weight mới, UI nhãn plan v0.8 (pattern B3-N14); nếu giữ 0 — chỉ thêm cột component vào CSV + README ghi rõ chưa dùng vào composite.

**AC**: AC1 script chấm + ghi sentiment_component idempotent, CSV cũ không vỡ (test đọc file cũ); AC2 bảng so f1 ≥4 weight có số thật (dán vào CHO-REVIEW); AC3 quyết định theo quy tắc Q09 ghi 1 dòng rõ; AC4 ≥6 test (average/normalize/ffill/graceful/CSV compat); AC5 tsc/eslint XANH, file <800 dòng, đúng scope packages/backtest + scripts (+ gri route nếu thêm field — không phá contract hiện có).

Post `CHO-REVIEW B3-N23` khi xong.

### B3-N22 — H1 (phần 2): UI trang Thuế + export CSV (N4/Bộ H — dùng API B3-N21; BA đặc tả 04:45 11/11)

Nguồn: plan v0.7 mục 15 N4; API `GET /api/tax-report?userId=&year=` đã sống từ B3-N21 (`90cc5eb`).

**Nội dung (thuần apps/web — KHÔNG đụng API/engine):**

1. Route mới `#/tax` + nav "Thuế" trong App.tsx (guard login sẵn có; đăng nhập mới thấy — qua middleware đã bảo vệ API).
2. Trang TaxPage: dropdown chọn năm (lấy từ data trả về; option "Tất cả các năm") → gọi API với userId từ getStoredUser → bảng theo năm: Giá trị bán, Thuế GTGD 0,1%, Cổ tức, Phí, Lãi/lỗ FIFO (tham khảo) + expand byItem (itemName + các số cùng cột). **Disclaimer bắt buộc hiển thị** — lấy đúng field `disclaimer` từ response, render nổi bật (KHÔNG hardcode lại nội dung).
3. Export CSV: nút tải theo năm đang chọn — generate client-side (Blob download, UTF-8 BOM để Excel mở tiếng Việt đúng), cột khớp bảng; rỗng (user chưa có giao dịch) → hiển thị thông báo graceful, nút export disable.
4. Format tiền: dùng formatCompact/số có phân cách đã có trong codebase; KHÔNG tự chế mới.

**AC**: AC1 route + nav + guard (test chưa login → LoginPage); AC2 bảng đúng shape `years[]` + byItem expand + disclaimer render từ response; AC3 export CSV BOM + cột khớp (test generator function); AC4 rỗng graceful; AC5 ≥4 test (web), tsc/eslint/vite build XANH, file <800 dòng, đúng scope apps/web.

Post `CHO-REVIEW B3-N22` khi xong.

### B3-N24 — G1: Bảng mapping tài sản → risk factors (nền tảng X-Ray/stress G2+G3; BA đặc tả 23:55 11/11)

Nguồn: plan v0.7 mục 15 Bộ G — lộ trình "Mở Phase 1: G1→G2→G3" (sếp duyệt 08/11); BA đánh giá effort NHỎ (`bo-tinh-nang-moi-...md` bảng Bộ G: nền tảng = factor engine gri-backtest, còn thiếu bảng mapping + upkeep).

**Nội dung (thuần data + helpers — KHÔNG đụng engine composite GRI):**

1. `packages/backtest/src/risk-mapping.ts` — bảng mapping `assetClass → factors[]` với weight (số 0–1, tổng mỗi asset = 1 hoặc ghi chú normalize). Factor ID DÙNG TÊN CÓ SẴN trong GRI engine (khớp registry factor của gri-backtest/gri-daily — worker đối chiếu code thật, không đặt tên mới ngoài registry). Class tối thiểu: `securities`, `crypto`, `gold`, `cash`, `savings`, `real-estate`, `other` (bộ CLASS_DEFAULTS của Assets UI — worker đối chiếu để khớp).
2. Helper `getRiskFactors(assetClass)` + `validateRiskMapping()` (bắt lỗi: class lạ, factorId không có trong registry, weight ngoài (0,1], tổng ≠1 không normalize được).
3. README (research/data hoặc package README): quy trình upkeep — BA cập nhật mapping khi thêm class mới, ghi nguồn quyết định từng dòng.

**AC**: AC1 mapping đủ ≥7 class chuẩn khớp CLASS_DEFAULTS thật; AC2 validate bắt đủ 3 loại lỗi (test khẳng định); AC3 ≥6 test; AC4 tsc/eslint XANH, file <800 dòng, đúng scope packages/backtest + README; AC5 KHÔNG thay đổi composite/weight GRI hiện hành (plan v0.6 giữ nguyên).

Post `CHO-REVIEW B3-N24` khi xong. G2/G3 (X-Ray + stress) sẽ dùng mapping này sau.

### B3-N25 — G2 (phần 1): Engine X-Ray chồng lấn + API /api/risk-xray (N2/Bộ G; BA đặc tả 04:15 12/11)

Nguồn: plan v0.7 mục 15 N2/G2 ("ETF VN30 + 3 CP ngân hàng = 61% cùng nhạy lãi suất VN" — hào phòng); nền tảng RISK_MAPPING B3-N24 đã gộp + Dashboard aggregates theo class.

**Nội dung (KHÔNG UI — UI là WP kế):**

1. Engine `packages/backtest/src/risk-xray.ts`: input `{ classAllocations: Array<{assetClass, amount}> }` (tổng giá trị danh mục theo class — worker đối chiếu shape aggregation thật của Dashboard/repo) → output per-factor composite exposure: `byFactor: [{factor, exposure 0–1, amountEquivalent}]` (exposure = Σ classWeight × classAmount / totalAmount) + `overlapWarnings: [{factor, exposure, message}]` khi exposure ≥ 0.6 ("~x% danh mục cùng nhạy [factor]") + portfolio-level `diversificationScore 0–100` (100 = đều 5 trụ). Message mẫu như plan (không khuyến nghị mua/bán — chỉ mô tả).
2. API `GET /api/risk-xray?userId=` (route tax-report pattern): đọc phân bổ theo class thật của user (join asset_item + asset_group theo userId, group class) → engine → `{byFactor, overlapWarnings, diversificationScore, disclaimer}` — disclaimer bắt buộc: "Phân tích tham khảo — KHÔNG phải khuyến nghị mua/bán đầu tư." User không có tài sản → `{byFactor:[], overlapWarnings:[], diversificationScore:0}` graceful.
3. Test ≥6 (engine thuần: exposure đúng số, ngưỡng 0.6 cảnh báo, 1 class duy nhất, danh mục đều → score 100, graceful rỗng) + test API qua auth (pattern tax-report.test).

**AC**: AC1 engine exposure khớp số test; AC2 cảnh báo ≥0.6 đúng ngưỡng; AC3 API scope userId + disclaimer + graceful rỗng (smoke/test); AC4 ≥6 test; AC5 tsc/eslint XANH + <800 dòng + đúng scope packages/backtest + apps/api; KHÔNG đổi composite GRI.

Post `CHO-REVIEW B3-N25` khi xong. B3-N26 (UI trang X-Ray) sẽ theo sau.

### B3-N26 — G2 (phần 2): UI trang X-Ray "Rủi ro của TÔI" (N2/Bộ G — dùng API B3-N25; BA đặc tả 08:20 12/11)

Nguồn: plan v0.7 mục 15 N2 — "Rủi ro của TÔI" hào phòng khó copy nhất; API GET /api/risk-xray đã sống từ B3-N25.

**Nội dung (thuần apps/web — KHÔNG đụng API/engine):**

1. Route mới `#/xray` + nav "Rủi ro" trong App.tsx (guard login sẵn có).
2. XrayPage: gọi GET /api/risk-xray?userId= (user hiện tại từ getStoredUser) → hiển thị:
   - DiversificationScore nổi bật (0–100, badge màu: ≥70 emerald / 40–69 amber / <40 rose — worker tự chọn màu hợp hệ Design已有);
   - Bảng byFactor: trụ, exposure %, giá trị tương đương (format tiền vi-VN có sẵn), sort giảm như API trả;
   - overlapWarnings render dưới dạng cảnh báo amber mỗi dòng message TỪ response (KHÔNG hardcode);
   - disclaimer render TỪ response field (data-testid) — KHÔNG hardcode nội dung;
   - totalAmount 0 → "Chưa có tài sản để phân tích" graceful.
3. KHÔNG thêm chức năng khuyến nghị mua/bán — chỉ mô tả (nghiệp vụ hào phòng: mô tả rủi ro tập trung, không tư vấn).

**AC**: AC1 route + nav + guard; AC2 score badge + bảng byFactor + warnings từ response; AC3 disclaimer từ response; AC4 rỗng graceful; AC5 ≥4 test web (render score/warnings/disclaimer/graceful), tsc/eslint/vite build XANH, file <800 dòng, đúng scope apps/web.

Post `CHO-REVIEW B3-N26` khi xong. G2 đóng khi gộp; G3 (stress test theo trụ) đặc tả sau.

### B3-N27 — G3: Stress test danh mục theo trụ GRI + API (N2/Bộ G — WP cuối Bộ G; BA đặc tả 23:55 12/11)

Nguồn: plan v0.7 mục 15 N2/G3 ("trụ Market lên 70 → danh mục dự kiến −x%" — neo backtest f1=.75); nền tảng RISK_MAPPING B3-N24 + computeRiskXray B3-N25 + gri_daily.csv có market/macro component thật.

**Nội dung (engine + API — KHÔNG UI):**

1. Engine `packages/backtest/src/stress-test.ts`: input `{classAllocations, pillarScores: {market, macro, sentiment}}` → cho mỗi trụ GRI: scenario "trụ lên 70" (mức RED sát ngưỡng) → portfolioImpact % = sensitivity(trụ) × exposure(trụ từ RISK_MAPPING × allocations) × (70 − 50)/50. **CHẶT (pattern Q09): sensitivity mỗi trụ PHẢI dẫn xuất từ bằng chứng backtest thật** — worker dẫn xuất từ gri-backtest (quan hệ điểm trụ → sụt giảm danh mục VN-Index trong dataset; ghi số + nguồn vào comment/README, KHÔNG tay-air; nếu data không đủ kết luận → dùng mệnh đề tham chiếu cố định ghi rõ "giả định tham chiếu plan v0.6" và đánh dấu conservative).
2. API `GET /api/stress-test?userId=` (pattern risk-xray): net invested per class + pillar scores ĐỌC TỪ gri_daily.csv mới nhất (engine computeSentimentComponent sẵn có cho sentiment; market/macro từ component thật CSV) → response `{scenarios:[{pillar, currentScore, stressedScore, portfolioImpact, message}], disclaimer}` — disclaimer: "Mô phỏng dựa trên dữ liệu lịch sử — tham khảo, KHÔNG phải tư vấn mua/bán đầu tư." Message chỉ mô tả.
3. Test ≥6 (engine: impact đúng số với sensitivity cố định, ngưỡng scenario, graceful CSV thiếu/rỗng, API auth + scope userId + disclaimer).

**AC**: AC1 sensitivity có nguồn bằng chứng ghi rõ (comment/README); AC2 engine impact khớp số test; AC3 API scope userId + disclaimer + graceful CSV thiếu; AC4 ≥6 test; AC5 tsc/eslint XANH + <800 dòng + đúng scope packages/backtest + apps/api; KHÔNG đổi composite GRI.

Post `CHO-REVIEW B3-N27` khi xong. G3 đóng → Bộ G hoàn chỉnh (G1-G4) — UI stress (nếu cần) WP kế.

### B3-N28 — G3 (phần 2): UI stress test gộp trang X-Ray (N2/Bộ G — dùng API B3-N27; BA đặc tả 00:00 13/11)

Nguồn: đặc tả B3-N27 ghi "UI stress (nếu cần) WP kế" — cần để người dùng thấy G3; API GET /api/stress-test đã sống.

**Nội dung (thuần apps/web):** trong XrayPage thêm section "Stress test theo trụ GRI": gọi GET /api/stress-test?userId= → bảng scenarios (trụ, score hiện tại → 70, portfolioImpact % tô màu theo mức: ≥−10% rose / −5..−10 amber / >−5 slate; message từ response) + disclaimer render từ response (KHÔNG hardcode); lỗi API (CSV thiếu) → ẩn section + không phá trang X-Ray hiện có; KHÔNG khuyến nghị mua/bán.

**AC**: AC1 section render scenarios từ response; AC2 màu impact theo mức; AC3 disclaimer từ response; AC4 lỗi API ẩn graceful không phá trang; AC5 ≥3 test web, gate XANH, <800 dòng, scope apps/web.

Post `CHO-REVIEW B3-N28` khi xong. Gộp xong → Bộ G toàn bộ ĐÓNG.

### B3-N29 — I1 (phần 1): Parser mass-import CSV CTCK (SSI/TCBS/VNDirect) — engine thuần (Bộ I; BA đặc tả 00:35 13/11)

Nguồn: plan v0.7 mục 15 Bộ I — "I1 mass-import CSV chuẩn xuất từ CTCK VN + Misa"; BA đánh giá acquisition weapon (getquin/Origin/Simplifi đều thắng bằng import).

**Nội dung (thuần packages/backtest — KHÔNG UI, KHÔNG DB):**

1. `packages/backtest/src/import-parser.ts`: nhận nội dung CSV (string) + định danh nguồn → trả `ImportResult { transactions: ParsedTx[], errors: ParseError[], meta }`. ParsedTx shape chuẩn khớp transaction DB (type buy/sell/dividend/fee, qty, price, fee, date ISO, note gốc).
2. Hỗ trợ ≥3 format CTCK: SSI, TCBS, VNDirect (mỗi format 1 profile cột — header VN khác nhau, date format khác nhau; **fixture tự tạo file mẫu nhỏ trong test — KHÔNG dùng dữ liệu user thật**, cấu trúc cột tham chiếu tài liệu công khai; nếu không tra được format thật → mệnh đề ghi rõ "giả định cột theo tài liệu phổ biến" + đánh dấu CẦN XÁC MINH user thật khi làm UI).
3. Chống lỗi: thiếu cột bắt buộc, date sai format, qty/price không parse được → ParseError {line, reason} — KHÔNG dừng toàn file (skip dòng lỗi, báo cuối).
4. Test ≥8 (mỗi format 1 happy path + ghép lỗi + BOM UTF-8 + header trùng tên khác thứ tự cột).

**AC**: AC1 ≥3 format profile; AC2 shape khớp transaction DB; AC3 lỗi theo dòng không dừng file; AC4 ≥8 test; AC5 tsc/eslint XANH + <800 dòng + scope packages/backtest + README. Post `CHO-REVIEW B3-N29` khi xong. UI wizard (dán file → preview → import) là WP kế.

### B3-N30 — I1 (phần 2): API import — POST /api/import/preview + /api/import/commit (Bộ I; BA đặc tả 23:59 13/11)

Nguồn: parser B3-N29 đã gộp (`653adfc`); UI wizard là WP kế.

**Nội dung (apps/api — KHÔNG UI):**

1. `POST /api/import/preview` body `{source: 'ssi'|'tcbs'|'vndirect', csv: string}` (qua auth): gọi engine B3-N29 → trả `{preview: ParsedTx[], errors: ParseError[], meta}` — KHÔNG ghi DB.
2. `POST /api/import/commit` body `{source, csv, userId, groupId}`: parse lại (không tin preview client) → lỗi >50% dòng → 400 với errors (không ghi nửa vời); hợp lệ → INSERT transaction theo batch cho các item khớp symbol/name trong groupId (item chưa có → tạo asset_item mới theo class securities/crypto...) → trả `{imported, skipped, errors}`. Ghi trong 1 transaction DB (all-or-nothing) — tránh nửa vời.
3. Rate limit sẵn có áp dụng; payload CSV >2MB → 413.
4. Test ≥6 (preview shape, commit all-or-nothing, lỗi >50% 400, user lạ/khác group → 403/404, payload lớn 413, source lạ 400).

**AC**: AC1 preview không ghi DB; AC2 commit all-or-nothing + đếm imported/skipped; AC3 bảo vệ scope userId/groupId (không ghi chéo user); AC4 >50% lỗi 400; AC5 ≥6 test + gate XANH + <800 dòng + đúng scope apps/api. Post `CHO-REVIEW B3-N30` khi xong. UI wizard (B3-N31) theo sau.

### B3-N31 — I1 (phần 3): UI wizard "Nhập liệu 1 ngày" 3 bước (Bộ I; BA đặc tả 00:20 14/11)

Nguồn: plan v0.7 mục 15 I1/I3 (wizard "3 bước có Dashboard"); API B3-N30 đã sống.

**Nội dung (thuần apps/web):**

1. Route `#/import` + nav "Nhập CSV": wizard 3 bước — (1) chọn nguồn SSI/TCBS/VNDirect + dán nội dung CSV hoặc chọn file (client-side đọc text); (2) PREVIEW: gọi POST /api/import/preview → bảng transactions + errors (line/reason) — dòng lỗi tô đỏ, cho phép xem trước trước khi ghi; (3) COMMIT: chọn/nhập groupId (danh sách group của user qua API nhóm có sẵn) + xác nhận → POST /api/import/commit → kết quả imported/skipped/errors + link về Dashboard.
2. Disclaimer/labels: ghi rõ nguồn giả định "CẦN XÁC MINH file thật" (meta.assumptions từ API) — hiển thị cho user; KHÔNG tự khuyến nghị.
3. Lỗi API (400/413/404) → hiển thị thông báo từ body.error, không crash (ErrorBoundary đã có; dùng http()).

**AC**: AC1 wizard 3 bước đủ flow; AC2 preview hiển thị errors theo dòng; AC3 commit dùng groupId thuộc user + hiển thị imported/skipped; AC4 assumptions từ meta hiển thị; AC5 ≥5 test web (flow + lỗi API graceful), gate XANH, <800 dòng, scope apps/web.

Post `CHO-REVIEW B3-N31` khi xong. I1 đóng → Bộ I còn I2/I3.

### B3-N32 — P0: Multi-currency normalize — Dashboard tổng đúng ngữ nghĩa (BA đặc tả 00:30 14/11)

Nguồn: BA browser-test 05/11 (P0 MVP cut — "Dashboard đang cộng ngang USD/VND, tổng sai ngữ nghĩa, chỉ có cảnh báo ⚠️"); điều kiện trước user thật ngoài sếp. Dataset tỷ giá usdvnd.csv (Yahoo, B2-N12) có sẵn.

**Nội dung (API + Dashboard — 1 WP):**

1. API `GET /api/portfolio/summary?userId=` (pattern risk-xray): đọc items theo userId → quy đổi từng item về VND bằng tỷ giá gần nhất từ usdvnd.csv (rate + date ghi vào meta) cho currency USD; SJC vàng giá đã là VND/lượng (không đổi); currency khác/không có tỷ giá → KHÔNG vào tổng, liệt kê `unpriced: [{itemId, currency}]`. Response: `{totalVND, byCurrency: [{currency, amount, rate?, rateDate?, amountVND?}], unpriced, meta: {usdRate, usdRateDate}, disclaimer}`.
2. Dashboard.tsx: thay cộng ngang bằng summary API — hiển thị totalVND chính + breakdown theo tiền tệ + unpriced cảnh báo riêng (giữ cảnh báo đa tiền tệ cũ thành breakdown chi tiết).
3. Test ≥6 (quy đổi đúng số: 1000 USD @26000 + 20M VND → 46M VND; SJC không đổi; currency lạ → unpriced; API scope userId; Dashboard render totalVND + breakdown + unpriced).

**AC**: AC1 tổng chỉ cộng sau quy đổi (test số khẳng định); AC2 tỷ giá nguồn usdvnd.csv + rate/date vào meta; AC3 unpriced tách riêng không làm sai tổng; AC4 Dashboard render đúng; AC5 ≥6 test + gate XANH + <800 dòng + đúng scope apps/api + apps/web.

Post `CHO-REVIEW B3-N32` khi xong. P0 MVP cut đóng khi gộp.

### B3-N33 — P0: Backup DB tự động hoá script + hướng dẫn (BA đặc tả 01:05 14/11)

Nguồn: điều kiện MVP cut trước user thật (BA: "backup DB" — mất data = chết dự án); pattern B3-N15 (script + hướng dẫn — KHÔNG tự kích hoạt).

**Nội dung (scripts + README — KHÔNG đụng launchd, KHÔNG đụng DB data):**

1. `scripts/backup-db.sh`: pg_dump si_dev qua `docker exec si-postgres` (container chính, format custom -Fc) → `backups/si-dev-YYYYMMDD.dump` (thư mục backups/ + .gitignore); retention xoá file cũ >7 ngày; exit code rõ; KHÔNG chứa password trong script (dùng env PGPASSWORD khi chạy hoặc container trust nội bộ — ghi rõ README).
2. `scripts/restore-db.sh` (đối chiếu): restore từ file dump với cảnh báo đè data.
3. README (apps/api hoặc research/data): 3 bước kích hoạt tay/cron — KHÔNG tự thêm launchd (pattern B3-N15: sếp duyệt khi bật); khuyến nghị giữ bản sao ngoài máy (rsync cloud/USB) — ghi trong README.

**AC**: AC1 script chạy tay OK exit 0 + file dump >0 bytes + header format custom (pg_restore --list đọc được); AC2 retention test bằng file giả cũ; AC3 README 3 bước + khuyến nghị offsite; AC4 KHÔNG tự kích hoạt cron; AC5 bash -n + backups/ gitignored + <800 dòng + scope scripts + README.

Post `CHO-REVIEW B3-N33` khi xong. P0 MVP cut còn: AUTH_DISABLED warning + seed-admin footgun (WP nhỏ sau).

### B3-N34 — P0: AUTH_DISABLED warning + seed-admin footgun (2 fix nhỏ gộp 1 WP — MVP cut; BA đặc tả 01:15 14/11)

Nguồn: phát hiện nghiệm thu B3-N16 (P2 backlog) + footgun seed-admin (phụ lục bo-tinh-nang 05/11: admin thứ 2 lấy nhóm data admin trước).

**Nội dung (apps/api — nhỏ):**

1. AUTH_DISABLED=1 bật → log WARN lớn khi khởi động: `[AUTH DISABLED] Chế độ dev không xác thực — KHÔNG chạy lên prod` (app.log.error + console.error).
2. seed-admin.ts: chỉ nhận nhóm của OLD_USER_ID env (đang hardcode UUID cũ); KHÔNG có OLD_USER_ID → không gán nhóm nào + log cảnh báo; cảnh báo khi admin đích đã có nhóm (đếm trước, log "admin X đã có N nhóm — gán thêm?" nhưng vẫn gán như trước).
3. Test: AUTH_DISABLED log (mock logger), seed-admin không OLD_USER_ID không đụng bảng group.

**AC**: AC1 warning log khi AUTH_DISABLED; AC2 seed-admin không OLD_USER_ID không gán + cảnh báo nhóm đã có; AC3 ≥3 test; AC4 tsc/eslint XANH + <800 dòng + đúng scope apps/api. Post `CHO-REVIEW B3-N34` khi xong. Gộp xong → **3/3 điều kiện MVP cut P0 ĐÓNG** (multi-currency + backup + hardening này).

### B3-N35 — I2: Template điền tay thông minh — parse bảng dán từ spreadsheet (Bộ I; BA đặc tả 01:30 14/11)

Nguồn: plan v0.7 mục 15 I2 — "template điền tay (dán bảng → parse)"; người dùng không có file CTCK vẫn nhập được 1 buổi.

**Nội dung (thuần packages/backtest — KHÔNG UI):**

1. Mở rộng `import-parser.ts`: nguồn `'template'` — parse **tab-separated** (dán từ Numbers/Excel/Google Sheets) hoặc CSV phẩy với header chuẩn tiếng Việt: `Ngày | Loại | Mã | Số lượng | Giá | Phí` (accept biến thể không dấu/kh Hoa: ngay, loai, ma, so luong, gia, phi qua normalizeHeader có sẵn; Loại map: mua→buy, bán→sell, cổ tức/dividend→dividend, phí→fee).
2. Kèm template mẫu (hằng số TEMPLATE_CSV + ghi README) để user copy về điền.
3. Test ≥6 (TSV dán chuẩn, biến thể header, map Loại tiếng Việt, lỗi dòng, CSV phẩy tương thích, rỗng).

**AC**: AC1 TSV + CSV phẩy cùng engine; AC2 map Loại tiếng Việt; AC3 template mẫu export; AC4 ≥6 test; AC5 gate XANH + <800 dòng + đúng scope packages/backtest. Post `CHO-REVIEW B3-N35` khi xong. UI chỉ cần thêm option nguồn 'template' (WP nhỏ kế, có thể gộp vào AC nếu <10 dòng — worker quyết).

### B3-N36 — I2 (phần 2): Option nguồn "template" trong wizard (Bộ I; BA đặc tả 10:05 14/11)

Nguồn: parser template B3-N35 đã gộp (`653adfc`-nhánh sau); SUPPORTED_SOURCES đã có 'template' — UI wizard hiện chỉ liệt kê 3 nguồn CTCK.

**Nội dung (thuần apps/web — nhỏ):**

1. ImportWizard.tsx: thêm option nguồn "Template điền tay" (giá trị source='template') — khi chọn: hiển thị TEMPLATE_CSV mẫu (fetch từ API preview sẽ trả meta.assumptions; hoặc hardcode 1 chuỗi khớp hằng số — worker đối chiếu shape thật, ghi nguồn) để user copy điền; flow preview/commit còn lại dùng nguyên.
2. Test: chọn nguồn template → placeholder/sample hiển thị → preview mock trả meta.assumptions (≥2 test).

**AC**: AC1 option template chọn được + sample hiển thị; AC2 flow preview/commit nguyên vẹn; AC3 ≥2 test; AC4 gate XANH + scope apps/web. Post `CHO-REVIEW B3-N36` khi xong. I2 đóng khi gộp.

### B3-N37 — H2: So lãi suất sổ tiết kiệm (bảng tham chiếu + UI so — Nhỏ, 1 WP; BA đặc tả 12:10 14/11)

Nguồn: plan v0.7 mục 15 H2/N5 — "So lãi suất sổ tiết kiệm (bảng upkeep)"; Class savings + số dư có sẵn; **lãi suất MANUAL upkeep** (ghi ngày cập nhật — KHÔNG scrape tự động, KHÔNG dữ liệu trả phí).

**Nội dung (data + API + UI — 1 WP):**

1. `packages/backtest/src/savings-rates.ts`: bảng lãi suất tiết kiệm các ngân hàng lớn VN (Vietcombank/BIDV/ACB/Techcombank/VPBank/TPBank) kỳ hạn 3/6/12 tháng — hằng số + `updatedAt` (ngày BA nhập) + nguồn ghi "công khai trang ngân hàng, tham khảo". Cảnh báo: số có thể lỗi thời — user đối chiếu trang ngân hàng.
2. API `GET /api/savings-compare?userId=`: items class savings theo userId (pattern portfolio-summary) → trả `{holdings: [{name, amount}], best: {bank, term, rate}, table: rates, updatedAt, disclaimer: "Lãi suất tham khảo có thể lỗi thời — đối chiếu trang ngân hàng chính thức."}`.
3. UI section trong Dashboard (hoặc Assets phần savings — worker chọn, ghi trong CHO-REVIEW): "Lãi suất sổ tiết kiệm của bạn so thị trường" — bảng so + best rate highlight.

**AC**: AC1 bảng ≥6 ngân hàng × ≥3 kỳ hạn + updatedAt; AC2 API scope userId + disclaimer; AC3 UI so minh bạch (không khuyến nghị chuyển ngân hàng — chỉ thông tin); AC4 ≥6 test; AC5 gate XANH + <800 dòng + đúng scope packages/backtest + apps/api + apps/web.

Post `CHO-REVIEW B3-N37` khi xong. Gộp xong → Bộ H còn H3 + H1✓.

### B3-N38 — H3: Nhắc định giá lại tài sản manual (BĐS/đồ quý) theo chu kỳ (Bộ H — WP cuối; BA đặc tả 13:10 14/11)

Nguồn: plan v0.7 mục 15 H3 — "Nhắc định giá lại tài sản manual theo chu kỳ + lịch sử revaluation"; `valuation_mode='manual'` + type 'revaluation' có sẵn trong schema.

**Nội dung (API + UI — 1 WP):**

1. API `GET /api/valuation-reminders?userId=`: items valuation_mode='manual' (BĐS/đồ quý...) — tính lần định giá gần nhất (transaction revaluation gần nhất theo item; không có → từ item created_at) → overdue theo chu kỳ mặc định 6 tháng → `{reminders: [{itemId, name, lastValuedAt, daysSince, overdue}], disclaimer}`. KHÔNG tự gửi email/push — chỉ in-app.
2. UI Dashboard section "Nhắc định giá lại" (dưới savings-compare): danh sách overdue tô amber + nút "Định giá lại" mở modal nhập giá mới → POST transaction type='revaluation' (endpoint API có sẵn CRUD transaction? — worker đối chiếu routes hiện có; nếu chưa có POST revaluation → thêm route nhỏ trong cùng WP).
3. Test ≥6 (API: overdue đúng, không overdue rỗng, scope userId; UI: render + modal + không crash; type revaluation ghi đúng).

**AC**: AC1 reminders tính đúng theo revaluation gần nhất; AC2 API scope userId + disclaimer tham khảo; AC3 UI modal ghi revaluation hoạt động (test); AC4 ≥6 test; AC5 gate XANH + <800 dòng + đúng scope apps/api + apps/web. Post `CHO-REVIEW B3-N38` khi xong. Gộp xong → **BỘ H ĐÓNG TOÀN BỘ** (H1✓ H2✓ H3).

### B3-N39 — N7 (phần 1): Life-stage timeline — data + engine gợi ý mục tiêu (P3 — R DUYỆT plan v0.7; BA đặc tả 22:15 16/11)

Nguồn: plan v0.7 mục 15 N7 (Phase 2/3 — sếp đã duyệt đưa toàn bộ đề xuất); Goal Planner có sẵn goal input.

**Nội dung (thuần packages/backtest — KHÔNG UI):**

1. `packages/backtest/src/life-stage.ts`: dữ liệu chuẩn các mốc sống VN (cưới ~27-30, sinh con, mua nhà ~30-35, con vào lớp 1, con đại học ~48-50, nghỉ hưu ~60) — mỗi mốc `{id, label, ageRange, suggestGoals: [{targetType, horizonYears, note}]}` ghi nguồn "chuẩn văn hóa VN tham khảo — user tự chỉnh".
2. Engine `suggestLifeStageGoals(currentAge, dependents?)`: trả mốc đang đến/đã qua + goals gợi ý cho 5 năm tới; KHÔNG khuyến nghị sản phẩm đầu tư — chỉ mục tiêu tài chính.
3. Test ≥6 (mốc đúng theo age, goals khớp data, biên tuổi, không suggest gì ngoài bảng, idempotent).

**AC**: AC1 data ≥7 mốc VN; AC2 engine theo age đúng; AC3 không khuyến nghị sản phẩm; AC4 ≥6 test; AC5 gate XANH + <800 dòng + đúng scope packages/backtest. Post `CHO-REVIEW B3-N39` khi xong. API/UI là WP kế.

### B3-N40 — N7 (phần 2): API life-stage + UI tab Goal Planner (Bộ N — WP cuối N7; BA đặc tả 00:05 17/11)

Nguồn: engine B3-N39 đã gộp (LIFE_STAGES 8 mốc + suggestLifeStageGoals + deny-list không khuyến nghị sản phẩm).

**Nội dung (apps/api + apps/web — 1 WP):**

1. API `GET /api/life-stage?userId=&age=` (age từ query — user nhập tuổi hoặc UI input): gọi engine → `{current, upcoming, passed, goals, source, disclaimer}` + 400 age sai; scope userId (auth middleware).
2. UI GoalPlanner: section/tab "Hành trình sống" — input tuổi → render current/upcoming/passed + goals gợi ý (note) + source/disclaimer từ response (KHÔNG hardcode) + nút "Dùng mục tiêu này" điền Goal Planner form sẵn có (targetType/horizonYears) — KHÔNG khuyến nghị sản phẩm.
3. Test ≥4 (API age validate + shape; UI render + deny-list không xuất hiện chữ sản phẩm + điền form).

**AC**: AC1 API age validate + shape; AC2 UI render từ response; AC3 điền form hoạt động (test); AC4 ≥4 test; AC5 gate XANH + <800 dòng + đúng scope apps/api + apps/web. Post `CHO-REVIEW B3-N40` khi xong. Gộp xong → **N7 ĐÓNG — Bộ N trọn (N1-N7)**.

### B3-N41 — N6/F3: Weekly digest in-app — engine thuần + UI (Bộ F; BA đặc tả 01:10 17/11)

Nguồn: plan v0.7 mục 15 N6/F3 — "Weekly digest in-app (email → CẦN SẾP)". **LƯU Ý KHẨN: Docker/Postgres đang CHẾT (disk 99%) — WP này THUẦN engine + UI, gate backtest/web là đủ, KHÔNG test DB.**

**Nội dung:**

1. Engine `packages/backtest/src/weekly-digest.ts`: input `{portfolioSummary (totalVND, byCurrency), griCurrent, reminders[], savingsBest}` → sinh digest tuần `{weekOf, sections: [{title, lines[]}], disclaimer: "Tổng hợp thông tin — KHÔNG phải khuyến nghị đầu tư."}` (pure — test không DB).
2. UI Dashboard card "Tổng hợp tuần" (collapsible): render digest từ props/response qua API summary sẵn có + engine; KHÔNG gửi email.
3. Test ≥6 (engine: sections có đủ GRI/thay đổi/reminders, weekOf đúng, rỗng graceful, deny-list không khuyến nghị; UI render + collapse).

**AC**: AC1 engine thuần test được không DB; AC2 deny-list không khuyến nghị; AC3 UI render + collapse; AC4 ≥6 test; AC5 gate backtest+web XANH (API test bỏ qua do DB chết — ghi rõ CHO-REVIEW) + <800 dòng + đúng scope packages/backtest + apps/web (+ apps/api route mỏng đọc engine nếu cần). Post `CHO-REVIEW B3-N41` khi xong.

### B3-N42 — F4: Notification center in-app (Bộ F — WP cuối; BA đặc tả 02:05 17/11)

Nguồn: plan v0.7 mục 15 F4 — "Notification center in-app"; dữ liệu thông báo đã có sẵn (GRI ngưỡng + valuation reminders overdue + weekly digest events). **LƯU Ý: Postgres chết — THUẦN web + API mỏng KHÔNG query DB (pattern B3-N41); KHÔNG gửi email/push.**

**Nội dung (thuần apps/web + API mỏng):**

1. Component `NotificationCenter.tsx`: gom thông báo IN-APP từ dữ liệu đã fetch sẵn ở Dashboard (GRI vượt ngưỡng hiện tại + valuation reminders overdue + digest tuần mới) → danh sách badge số + dropdown/panel; đã đọc → localStorage per-user (si_notif_read_<userId>).
2. KHÔNG tạo bảng DB, KHÔNG API mới — mỗi nguồn đã có endpoint/route riêng.
3. Test ≥4 (badge đếm đúng từ data, đã-đọc nhớ localStorage, panel render items, rỗng graceful).

**AC**: AC1 badge + panel từ data fetch sẵn; AC2 đã-đọc localStorage per-user; AC3 rỗng graceful; AC4 ≥4 test; AC5 gate web XANH (bỏ API DB test — ghi rõ) + <800 dòng + đúng scope apps/web. Post `CHO-REVIEW B3-N42` khi xong. Gộp xong → **BỘ F ĐÓNG TOÀN BỘ** (F1✓F2✓F3✓F4).

### B3-N43 — Bộ L WP-a: L1 Refresh đủ 12 ticker giá + USDVND + L2 Nhãn độ tươi (BA đề xuất 20:45 + ĐÍNH-CHÍNH 23:15 17/11 — Cô cô duyệt theo Q08, P0; đặc tả 23:15, sửa 23:59 17/11)

Nguồn: docs/proposal-bo-tinh-nang-L-J-K-2026-11-17.md mục Bộ L (E1-E6 kiểm thật 20:35) + ĐÍNH-CHÍNH BA 23:15 (sửa số: **12 ticker giá engine dùng**, KHÔNG phải 15). Làm được ngay KHÔNG cần Postgres. Bằng chứng gốc: E2 `scripts/fetch-yahoo-extra.ts:23` hardcode `P2=2026-11-01` → refresh chạy hằng ngày nhưng dữ liệu dừng 30/10 (lỗi im lặng); hiện trạng thực: **0/12 đang được làm mới** — 9/12 KHÔNG có script refresh (GSPC/DJI/IXIC/DXY/WTI/BZ/HG/TNX/IRX), 2/12 (VNINDEX/VN30) chỉ refresh khi có FireAnt token (chưa có), 1/12 (GC=F) có script nhưng hỏng P2; **USDVND cũng đứng 30/10** (cùng lỗi P2) và Dashboard totalVND (B3-N32 `portfolio-summary.ts:28-42`) đang quy USD theo tỷ giá 30/10 cũ 18 ngày.

**Nội dung:**

1. **L1 — Refresh đủ 12 ticker giá engine dùng + USDVND, ngày kết thúc động**: `P2 = thời điểm chạy` (bỏ hardcode, cả GC=F lẫn USDVND); 1 hằng số chung export = đúng 12 ticker runGriDaily dùng (KHÔNG 2 danh sách tách rời — test khẳng định 2 nơi cùng nguồn); viết script refresh cho 9 ticker chưa có (mã Yahoo theo quy ước B2-N09/B2-N12); VNINDEX/VN30 giữ fail-gracefully khi không FireAnt token (đúng luật — không tự tạo token); giữ USDVND/VIX của yahoo-extra; CPI World Bank tần suất thấp — xử lý khi L3 (B3-N44) gộp CPI; wrapper log WARN khi file ghi xong mà ngày cuối KHÔNG tiến (bắt lỗi im lặng kiểu E2).
2. **L2 — Nhãn độ tươi** (plan mục 6 "quan sát được áp dụng cả cho dữ liệu đầu vào"): GRI lưu `inputs_asof` theo trụ; `/api/gri/current` trả thêm `stale` + `staleDays` khi phiên GRI cũ hơn hôm nay > 3 phiên giao dịch, hoặc 1 trụ có đầu vào cũ hơn phiên chấm > 3 phiên; L2 phủ cả `rateDate` tỷ giá: `/api/portfolio/summary` nhãn cũ khi tỷ giá > 3 phiên (Dashboard totalVND đang quy theo giá 30/10); Dashboard + trang GRI hiển thị "dữ liệu cũ N ngày — <trụ>".

**Ràng buộc:** KHÔNG chi tiền (nguồn Yahoo/CafeF free hiện có); KHÔNG tự chạy fetch loop — chỉ sửa code + test; FireAnt vẫn skip khi không token (giữ nguyên fail-gracefully); API route gri có thể test KHÔNG DB nếu đọc CSV trực tiếp (pattern route mỏng); nếu portion nào bắt buộc DB test → ghi mệnh đề và bỏ test đó, gate phần còn lại (Postgres vẫn chết).

**AC**: AC1 P2 động (GC=F + USDVND) + hằng số 12 ticker chung 2 nơi khớp (test); AC2 WARN khi ngày cuối không tiến (test log giả lập); AC3 `inputs_asof` theo trụ + `stale`/`staleDays` trên /api/gri/current + nhãn cũ rateDate >3 phiên (test); AC4 UI 2 bề mặt hiển thị nhãn cũ (test web); AC5 ≥6 test tổng + tsc/eslint XANH + <800 dòng + đúng scope (scripts + packages/shared hoặc api route + apps/web). Post `CHO-REVIEW B3-N43` khi xong. Gộp xong → Bộ L còn WP-b (L3), WP-c (L4+L5).

**Ghi chú cho BA đã soi trước B3-N42:** 2 vấn đề (chuông theo trạng thái; 4 nhãn band) được xếp WP-c B3-N45 (L4+L5) — B3-N42 KHÔNG sửa lại, worker đừng đụng NotificationCenter trong WP này.

### B3-N44 — Bộ L WP-b: L3 Parity production ↔ backtest (BA đề xuất 20:45 + ĐÍNH-CHÍNH 23:15 — duyệt Q08; đặc tả 02:25 18/11)

Nguồn: docs/proposal-bo-tinh-nang-L-J-K-2026-11-17.md mục Bộ L, bằng chứng E4: backtest B2-N15 gộp CPI vào trụ Vĩ mô (packages/backtest/src/gri-backtest.ts:368-383) nhưng runGriDaily (routes/gri.ts, factorForPillar) KHÔNG gộp CPI → con số hiển thị là cấu hình f1=.600 trong khi GriPage.tsx:223 ghi "đã backtest (f1=.75, plan v0.6 — CPI Macro)" — nhãn kiểm chứng không mô tả con số đang hiển thị. ĐÍNH-CHÍNH BA: cấu hình đúng = 12 ticker giá + 2 CPI (CPI_USA/CPI_VNM World Bank) = 14 series.

**Nội dung:**

1. **1 hàm buildGriFactors() dùng chung** cho runGriBacktest VÀ runGriDaily (gồm CPI World Bank ffill không-lookahead đúng pattern B2-N15) — KHÔNG 2 đường chấm factor tách rời; runGriDaily ghi tiếp 3 cột inputs_* từ B3-N43 (giữ nguyên backward-compatible).
2. **Test parity**: GRI daily chấm ngày D == giá trị chuỗi backtest ngày D với bộ trọng số chính thức f1=.750 (data fixture tmpdir, không DB).
3. **Nhãn f1 trên UI lấy từ hằng số cấu hình đang chạy** — GriPage/Dashboard KHÔNG gõ tay "f1=.75" nữa: API /api/gri/current (hoặc cấu hình engine export) trả f1 đang dùng; nhãn hiển thị đúng mô hình thật.

**Ràng buộc:** KHÔNG chi tiền (CPI World Bank free đã có fetch-worldbank-cpi); KHÔNG đụng NotificationCenter/griBand (chốt B3-N45); Postgres chết → bỏ test DB nếu vấp, ghi mệnh đề (route mỏng đọc CSV fixture tmpdir như B3-N43); giữ backward-compat cột CSV GRI (deep-equal test như B3-N11).

**AC**: AC1 buildGriFactors() chung 2 đường + CPI gộp vào Vĩ mô đúng pattern B2-N15 (test); AC2 parity test ngày D khớp chuỗi backtest f1=.750 (test); AC3 nhãn f1 từ cấu hình chạy thật không gõ tay (test khẳng định nhãn chứa giá trị hằng số); AC4 ≥6 test + tsc/eslint XANH + <800 dòng + scope packages/backtest + apps/api + apps/web (nếu nhãn). Post `CHO-REVIEW B3-N44` khi xong. Gộp xong → Bộ L còn WP-c (B3-N45: L4+L5).

### B3-N45 — Bộ L WP-c: L4 Một thang một nguồn + L5 Chuông theo sự kiện (BA đề xuất + duyệt Q08; đặc tả 06:15 18/11 — WP CUỐI Bộ L)

Nguồn: proposal Bộ L E5 (GRI 60,49 mang 4 nhãn khác nhau: Dashboard "rủi ro cao" đỏ biên ≤51 · GriPage "ORANGE cao" biên <51 · Telegram ">51 AMBER" · chuông "cảnh báo vàng" — không bề mặt nào dùng thang plan 4.2) + E6 (chuông B3-N42 theo TRẠNG THÁI id gri-<ngày> → nhiễu hằng ngày vì GRI ≥26 liên tục từ 28/10 — lỗi đặc tả mơ hồ, không phải lỗi worker). Gom luôn nhắc B3-N43: digest + chuông chưa nhúng stale.

**Nội dung:**

1. **L4 — griBand() một nguồn** export từ packages/shared theo plan 4.2: [0,26) An toàn · [26,51) Cảnh giác · [51,76) Nguy cơ cao · [76,100] Khủng hoảng — màu xanh/vàng/cam/đỏ; Dashboard + trang GRI + chuông + digest + Telegram (scripts/gri-alert-telegram.ts) đều gọi 1 hằng duy nhất; KHÔNG còn biên 51 lệch nhau.
2. **L5 — Chuông theo SỰ KIỆN** (không theo trạng thái): thông báo GRI chỉ khi (a) vượt LÊN 1 band so phiên trước, hoặc (b) Δ≥10 so phiên trước, hoặc (c) Δ≥20 trong 7 phiên (khớp plan 4.2 + F2); id theo sự kiện `gri-<band>-<ngày vào band>`; GRI đứng yên trong 1 band → KHÔNG tạo thông báo mới; chuông cần biết phiên trước → dùng history đã có (/api/gri/history) hoặc truyền giá trị phiên trước qua props — KHÔNG API mới, KHÔNG bảng DB.
3. **Nhãn stale vào digest + chuông** (nhắc B3-N43): card digest + panel chuông hiển thị "dữ liệu cũ N phiên" khi /api/gri/current trả stale (sẵn từ B3-N43) — nếu phình scope thì ghi mệnh đề bỏ, ưu tiên L4+L5.

**Ràng buộc:** KHÔNG chi tiền; KHÔNG bảng DB; KHÔNG API mới; Postgres chết → bỏ test DB (fixture tmpdir pattern B3-N43/N44); Dashboard.tsx hiện 756 dòng — tách nhãn band ra dùng import shared, đừng để vượt 800; Telegram script sửa cả band lẫn sự kiện cho tin thật khi sếp có bot (test bằng unit, không gửi thật).

**AC**: AC1 griBand() duy nhất packages/shared + test bảng biên 25,99/26/50,99/51/75,99/76 + mọi bề mặt import từ đó (test quét không còn nhãn hardcode); AC2 chuông theo sự kiện — test: đứng yên 1 band 5 phiên → 0 thông báo mới, Δ≥10 → có, vượt band → id gri-<band>-<ngày> (test); AC3 stale hiển thị digest + chuông (hoặc mệnh đề bỏ ghi rõ); AC4 ≥8 test + tsc/eslint XANH + mọi file <800 + scope packages/shared + apps/web + apps/api (nếu route trả band) + scripts. Post `CHO-REVIEW B3-N45` khi xong. Gộp xong → **BỘ L ĐÓNG TOÀN BỘ** → việc kế K0/J1 theo QUEUE.

### B3-N46 — Bộ K K0: POC nguồn dữ liệu doanh nghiệp — WP NGHIÊN CỨU, gate cho K2/K3 (BA đề xuất Bộ K 23:14 — duyệt Q08 phần (A); đặc tả 22:20 19/11)

Nguồn: docs/proposal-bo-tinh-nang-L-J-K-2026-11-17.md mục Bộ K bảng WP K0. "WP nghiên cứu kiểu B3-N05 — KHÔNG code sản phẩm". Exit chọn nguồn chính cho soi mã K2 + lọc K3.

**Nội dung:**

1. Bảng ≥4 nguồn dữ liệu cơ bản doanh nghiệp: VNDIRECT finfo · FireAnt fundamentals (cùng token VN giá — token HIỆN CHƯA CÓ → đo "khả năng nếu có token" + mệnh đề) · CafeF trang tài chính doanh nghiệp · SSI FastConnect/MCP · (tự đề xuất thêm nếu phát hiện) — mỗi nguồn đánh 6 tiêu chí: chi phí / license-điều khoản dùng lại / độ ổn định API-trang / độ phủ VN30 / BCTC ≥5 năm / khả năng truy cập KHÔNG token.
2. Bằng chứng thật từng ô bảng: link nguồn + ngày kiểm + log/snapshot gọi thật khi được (free endpoint thử 1 lần cho phép); KHÔNG chi tiền, KHÔNG đăng ký gói, KHÔNG lưu credential vào repo/log.
3. Exit: chọn 1 nguồn chính + ≥2 fallback ghi rõ lý do; nếu 0 nguồn khả thi không chi tiền → ghi mệnh đề ngoại lệ "K2 chỉ dùng giá + tin" (pattern B3-N05).

**AC**: AC1 bảng ≥4 nguồn × 6 tiêu chí có bằng chứng thật (link + ngày + proof); AC2 ≥2 fallback khả dụng; AC3 exit quyết nguồn chính (hoặc mệnh đề ngoại lệ) có lý do; AC4 evidence file `review/plan/evidence/B3-N46-*.md` đúng template + entry research-log nếu phát hiện mới (đúng template, nối cuối); AC5 KHÔNG code sản phẩm (chỉ script thử nghiệm ngoài src nếu cần, KHÔNG commit vào apps/packages). Post `CHO-REVIEW B3-N46` khi xong. Gộp = evidence + bảng (nếu có file docs) → K2 chờ sếp + Q03(14).

### B3-N48 — Bộ J J1: Bảng hỏi → hồ sơ 5 bậc (engine PURE — KHÔNG UI, KHÔNG hiển thị user; BA đề xuất Bộ J 23:14 — duyệt Q08 phần (A); đặc tả 00:15 20/11)

Nguồn: docs/proposal-bo-tinh-nang-L-J-K-2026-11-17.md mục Bộ J bảng WP J1 (Module C1 — yêu cầu gốc C). Part (A) đã duyệt: engine PURE, KHÔNG nêu mã/sản phẩm, KHÔNG hiển thị cho user (UI là J5 — CHỜ SẾP). KHÔNG cần Postgres.

**Nội dung:**

1. Engine `investor-profile.ts` (packages/backtest): 8–10 câu hỏi tiếng Việt — mục tiêu, thời hạn, mức sụt chịu được (hỏi bằng VND trên số dư thật: "100 triệu còn 80 triệu sau 3 tháng — bạn làm gì?"), nhu cầu thanh khoản, độ ổn định thu nhập, kinh nghiệm, ràng buộc (vd "không crypto"); mỗi lựa chọn có điểm minh bạch → tổng điểm → 1 trong 5 bậc: Bảo thủ / Thận trọng / Cân bằng / Tăng trưởng / Chủ động.
2. Result gồm: per-question scores + tổng + bậc + lý do "vì sao bạn là X" + disclaimer "công cụ tự đánh giá tham khảo — KHÔNG phải tư vấn đầu tư"; người dùng tự chọn bậc khác được → ghi nhận lệch (override: {chosen, scoredBand}).
3. Ràng buộc user (vd "không crypto") được ghi nhận trong result cho J2 dùng (loại lớp tài sản tương ứng).

**Ràng buộc:** KHÔNG Postgres, KHÔNG UI, KHÔNG API (J5 mới nối DB/UI — chờ sếp + Q03(14)); deny-list test quét output KHÔNG chứa tên mã/quỹ/sản phẩm đầu tư (chuẩn B3-N39); điểm và biên bậc đặt làm hằng export (J2/J3 dùng lại).

**AC**: AC1 scoreProfile(answers) pure deterministic + per-question scores minh bạch (test); AC2 biên 5 bậc đúng (test điểm biên giữa các bậc); AC3 override ghi nhận lệch (test); AC4 ràng buộc ghi nhận (test); AC5 ≥8 test + deny-list + tsc/eslint XANH + <800 dòng + scope packages/backtest. Post `CHO-REVIEW B3-N48` khi xong. Gộp xong → J2 (B3-N49).

### B3-N49 — Bộ J J2: 5 template phân bổ ĐÃ BACKTEST theo loại tài sản (engine PURE — BA đề xuất Bộ J — duyệt Q08 phần (A); đặc tả 15:10 21/11)

Nguồn: docs/proposal-bo-tinh-nang-L-J-K-2026-11-17.md mục Bộ J bảng WP J2 (Module C2). Dùng đầu ra J1 (B3-N48: INVESTOR_PROFILE_BANDS + constraints). KHÔNG UI/API/Postgres; KHÔNG nêu tên sản phẩm/mã cụ thể (LOẠI tài sản được phép).

**Nội dung:**

1. Hằng `ALLOCATION_TEMPLATES` (packages/backtest): 5 template tương ứng 5 bậc Bảo thủ→Chủ động — dải % theo LOẠI tài sản (tiền gửi · vàng · cổ phiếu VN · cổ phiếu Mỹ · crypto), mỗi lớp 1 dải [min,max] và dải tổng = 100; đặt hằng export cho J3/J4 dùng lại.
2. Backtest THẬT mỗi template trên dataset hiện có (2020–2025, research/data: VNINDEX/proxy, sp500, GC=F × USDVND, BTC; tiền gửi = lãi cố định giả định ghi rõ) — qua runBacktest engine → metrics CAGR, vol, maxDD, thời gian hồi phục cho từng template + từng lớp đóng góp.
3. Result: metrics + **giả định** (lãi tiền gửi cố định x%/năm — ghi số, vàng GC=F×USDVND chưa tính chênh SJC, chưa tính phí/thuế) + **giới hạn** + nhãn "kết quả quá khứ — không cam kết kết quả tương lai"; ràng buộc J1 (constraints từ scoreProfile — vd khong_crypto) → lớp tương ứng bị loại (0%) + ghi nhận trong result.

**Ràng buộc:** KHÔNG fetch mới (dùng dataset đã có — yahoo tươi 19/11); KHÔNG Postgres; deny-list test quét output KHÔNG chứa tên mã (vcb/fpt/ssi…)/quỹ mở/ETF tên riêng/bảo hiểm — chỉ LOẠI tài sản.

**AC**: AC1 5 template dải % hợp lệ (sum biên 100, dải mỗi lớp min<max) + khớp 5 bậc J1 (test); AC2 backtest thật 2020–2025 → metrics đầy đủ cho 5 template (test khẳng định metrics hữu hạn + không NaN); AC3 ràng buộc J1 loại lớp đúng (test khong_crypto → crypto 0); AC4 giả định + giới hạn + nhãn quá khứ trong result (test khẳng định chuỗi); AC5 ≥8 test + deny-list + tsc/eslint XANH + <800 dòng + scope packages/backtest. Post `CHO-REVIEW B3-N49` khi xong. Gộp xong → J3 (B3-N50 — quy tắc nghiêng GRI, dùng griBand L4 + stale L2).

### B3-N50 — Bộ J J3: Quy tắc nghiêng theo GRI CÓ LÝ DO (engine PURE — BA đề xuất Bộ J — duyệt Q08 phần (A); đặc tả 16:40 21/11)

Nguồn: docs/proposal-bo-tinh-nang-L-J-K-2026-11-17.md mục Bộ J bảng WP J3 (Module C3). Dùng griBand() (L4/B3-N45), stale fields (L2/B3-N43), ALLOCATION_TEMPLATES (J2/B3-N49). KHÔNG UI/API/Postgres.

**Nội dung:**

1. Bảng quy tắc nghiêng theo band hiện tại (id từ griBand): **Nguy cơ cao** → giảm dải cổ phiếu VN/Mỹ 5–10 điểm %, tăng tiền gửi/vàng; **Khủng hoảng** → phòng thủ mạnh hơn (ghi số cụ thể từng quy tắc); An toàn/Cảnh giác → KHÔNG nghiêng (giữ template).
2. Input: template của bậc (J2) + bandId + stale (chỉ áp khi GRI KHÔNG stale — stale → trả template gốc + reason 'GRI dữ liệu cũ — không nghiêng'); output: adjusted template + reasons (mỗi quy tắc 1 chuỗi lý do) + backtest CÓ/KHÔNG quy tắc trên dataset 2020–2025 (metrics minh bạch "quy tắc này làm gì trong quá khứ" — pattern J2).
3. Công tắc tắt: enabled=false → template gốc không nghiêng.

**Ràng buộc:** KHÔNG fetch mới; deny-list không tên mã/sản phẩm; KHÔNG khuyến nghị giao dịch cụ thể (chỉ dải % theo LOẠI); disclaimer tái dùng hằng J2.

**AC**: AC1 bảng quy tắc theo band — test biên (Nguy cơ cao/Khủng hoảng có quy tắc; An toàn/Cảnh giác không); AC2 stale → không nghiêng + reason (test); AC3 mỗi quy tắc có lý do (test); AC4 backtest có/không quy tắc metrics hữu hạn (test); AC5 công tắc + ≥8 test + deny-list + tsc/eslint XANH + <800 + scope packages/backtest. Post `CHO-REVIEW B3-N50` khi xong. Gộp xong → phần (A) Bộ J còn J2-J3 xong; J4/J5 (UI) CHỜ SẾP + Q03(14) → hàng đợi kế K0's K2 cũng chờ sếp → báo cáo sếp quyết.

### B3-N47 — Bộ L L2b: Stale cho trụ tần suất thấp (CPI năm) — WP nhỏ (VIỆC MỞ 02:00 19/11; Cô ô quyết phương án theo Q01 sau 2 lần hỏi BA không trả lời — BA có quyền phản đối; đặc tả 20:15 21/11)

Nguồn: chạy thật 18:23 18/11 ghi `inputs_macro='2024'` (CPI World Bank tần suất NĂM) → ngưỡng '>3 phiên' B3-N43 đánh trụ Vĩ mô stale ~415 phiên VĨNH VIỄN = nhiễu hằng ngày trên Dashboard.

**Quyết (Q01 — phương án A đã sửa):** trụ tần suất NĂM (CPI) stale khi THIẾU NĂM TRƯỚC (năm hoàn chỉnh cuối cùng) — tức inputs_macro >= năm hiện hành − 1 thì KHÔNG stale (World Bank công bố trễ → thiếu năm hiện hành là bình thường); thiếu cả năm trước → stale macro có lý do. Trụ tần suất ngày (market/sentiment) giữ nguyên ngưỡng >3 phiên. Hằng export để test + J3 tái dùng.

**Nội dung:** computeGriStaleness phân biệt tần suất theo trụ (cột inputs_* hiện có — CPI nằm trong inputs_macro; thêm hằng CPI_YEAR_GRACE = 1); test: inputs_macro='2024' + phiên 2026 → KHÔNG stale (hết nhiễu); inputs_macro='2024' + phiên 2030 → stale có lý do; market/sentiment giữ >3 phiên (không regress); staleDays cho trụ năm tính theo năm (không theo phiên).

**AC**: AC1 trụ năm không stale khi có năm trước (test inputs_macro='2024' + phiên 2026 → macro KHÔNG trong stalePillars); AC2 trụ năm stale khi thiếu năm trước (test); AC3 trụ ngày giữ >3 phiên không regress (test cũ 13/13 gri-stale vẫn xanh); AC4 UI nhãn đúng (dữ liệu cũ — chỉ liệt kê trụ thật stale); AC5 ≥6 test + tsc/eslint + <800 + scope packages/backtest (computeGriStaleness) + apps/api nếu route. Post `CHO-REVIEW B3-N47` khi xong. Gộp xong → VIỆC MỞ stale khép; hàng đợi engine đã DUYỆT về 0 — việc kế chờ sếp (J4/J5+K1-K4, K2) hoặc BA trình mới.
