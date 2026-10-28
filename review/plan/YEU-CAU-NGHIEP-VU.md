# YEU-CAU-NGHIEP-VU — backlog yêu cầu (Anh BA giữ)

Quy tắc đọc/ghi:

- Mỗi yêu cầu là một mục `### R<ID>` (R01, R02…) **nối cuối file**; chỉ dòng `Ưu tiên`/`Trạng thái` được sửa trực tiếp.
- Chuỗi trạng thái: `NHÁP → CHỜ ĐỒNG THUẬN → DUYỆT → ĐANG LÀM → CHỜ NGHIỆM THU → HOÀN THÀNH / BỊ LOẠI`.
- **WP chỉ được lập từ R ở trạng thái DUYỆT** (luật 0.19).
- AC phải kiểm chứng được bằng số liệu/màn hình/log/query DB — cấm "chạy tốt", "đẹp".

## Mẫu R

### Rxx — <tên ngắn>

- **Nguồn**: sếp nói gì, khi nào (nguyên văn ngắn)
- **Vấn đề/Bối cảnh**: vì sao cần
- **User story**: Là \<vai\>, tôi muốn \<việc\>, để \<giá trị\>
- **Tiêu chí nghiệm thu (AC)**: AC1 … / AC2 …
- **Không nằm trong phạm vi (Non-goals)**: …
- **Giả định & câu hỏi mở**: …
- **Ưu tiên**: P0/P1/P2 — **Trạng thái**: NHÁP

## VIỆC MỚI TỪ SẾP

- 2026-10-28 ~22:45 (miệng, qua phiên điều phối): "Xây ra quy trình cùng BA, nhớ ghi ra files và hướng dẫn quy trình follow theo. Khi gặp vấn đề cần phải hỏi hay học cùng nhau ra quyết định. Tao trao toàn quyền cho mày + BA." → đã dựng quy trình; ủy quyền ghi ở Q01 `QUYET-DINH.md`.

### R01 — Nghiên cứu chuyên sâu Investify (đối thủ Module D)

- **Nguồn**: `docs/research-log.md` entry 2026-10-28 ghi "Cần một lượt nghiên cứu riêng cho Investify — đối thủ AI-research gần nhất với Module D".
- **Vấn đề/Bối cảnh**: Module D (khám phá & phân tích sâu) chưa có bức tranh đối thủ AI-research đầy đủ; Investify là gần nhất, cần deep-dive trước khi chốt khác biệt.
- **User story**: Là BA, tôi muốn có deep-dive Investify trong research-log, để soạn R cho Module D trên cơ sở thực tế thị trường.
- **Tiêu chí nghiệm thu (AC)**:
  - AC1: entry mới cuối research-log đúng template (5–10 phát hiện có nguồn link; có "Hàm ý cho smart-invest" đối chiếu Module D).
  - AC2: chỉ nối thêm cuối file, không sửa nội dung cũ.
- **Non-goals**: không sửa product-plan trong WP này.
- **Giả định & câu hỏi mở**: Investify còn hoạt động đến nay (cần xác minh trong entry).
- **Ưu tiên**: P1 — **Trạng thái**: DUYỆT (BA quyết tạm theo ủy quyền Q01; sếp giữ quyền phủ)

### R02 — Soát kế hoạch sản phẩm v0.1 với tư cách QA nghiệp vụ

- **Nguồn**: `docs/product-plan.md` v0.1 ghi "Draft, chờ sếp duyệt"; sếp ủy quyền BA+Manager (Q01).
- **Vấn đề/Bối cảnh**: baseline xây dựng cần bản plan đã được soát độc lập; thiếu soát thì AC yếu sẽ lan vào WP code.
- **User story**: Là BA, tôi muốn có báo cáo soát 13 mục của product-plan kèm câu hỏi, để nâng plan thành baseline có AC kiểm chứng được.
- **Tiêu chí nghiệm thu (AC)**:
  - AC1: báo cáo có nhận xét cho từng mục 1–13 (mục ổn ghi "OK" + lý do).
  - AC2: có "CÂU HỎI CẦN BA" đánh số, mỗi câu cụ thể.
  - AC3: có "TOP 3 RỦI RO" kèm đề xuất giảm rủi ro.
- **Non-goals**: không sửa product-plan trong WP này; không chốt stack kỹ thuật (đó là Q02).
- **Giả định & câu hỏi mở**: người soát độc lập với người soạn plan.
- **Ưu tiên**: P0 — **Trạng thái**: DUYỆT (BA quyết tạm theo ủy quyền Q01; sếp giữ quyền phủ)
