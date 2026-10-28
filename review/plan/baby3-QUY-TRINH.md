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
