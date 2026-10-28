# baby2-QUY-TRINH — đặc tả WP của baby2

Luật cứng áp dụng: mục 0 của `ZCODE-QUY-TRINH.md` (trên develop). Quy trình phối hợp: `QUY-TRINH-LAM-VIEC.md`.

Quy tắc: mỗi WP một mục `### <WP>` nối cuối file; ghi chú/nhật ký nối cuối, không sửa phần trên.

### B2-N01 — Nghiên cứu chuyên sâu Investify (nguồn R01)

- **Loại**: A (không cần slot).
- **Mục tiêu**: lấp khoảng trống nghiên cứu mà `docs/research-log.md` ngày 2026-10-28 đã ghi: "Cần một lượt nghiên cứu riêng cho Investify — đối thủ AI-research gần nhất với Module D".
- **Việc làm**:
  1. Dùng WebSearch/WebFetch tra Investify (investify.vn): tính năng stock research/portfolio tracking AI, giá/gói, điểm mạnh yếu theo review người dùng, cập nhật mới nhất 2026.
  2. Nối (append, KHÔNG sửa nội dung cũ) vào **cuối** `docs/research-log.md` một entry đúng template ở đầu file: tiêu đề `## 2026-10-29 — Investify (deep-dive)`, 5–10 bullet phát hiện chính, danh sách nguồn có link, mục "Hàm ý cho smart-invest" (đối chiếu Module D).
  3. Nếu môi trường ghi được git: commit lên nhánh riêng `fix/baby2-b2n01` rẽ từ develop mới nhất, chỉ `git add docs/research-log.md`, message `docs: nghiên cứu deep-dive Investify (B2-N01)` + Co-Authored-By. Nếu không ghi được git: ghi toàn bộ entry vào `.team/out/baby2-B2-N01.md` và post lên board cho Cô cô chép.
- **AC (BA nghiệm thu)**:
  - AC1: entry mới đúng template (Phát hiện chính 5–10 bullet có nguồn link; có "Hàm ý cho smart-invest" đối chiếu Module D).
  - AC2: `git diff` (nếu commit) chỉ có dòng thêm vào cuối `docs/research-log.md`, không dòng xóa/sửa nội dung cũ.
  - AC3: đã post `CHO-REVIEW B2-N01` kèm hash commit hoặc đường dẫn file out/.
- **Nghiệm thu**: review code = worker rảnh; BA nghiệm thu theo AC.

### NHẬT KÝ (nối tiếp dưới đây)
