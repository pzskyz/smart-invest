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
