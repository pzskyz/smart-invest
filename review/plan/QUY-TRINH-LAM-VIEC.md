# QUY-TRINH-LAM-VIEC — quy trình gốc của dự án (mọi vai phải theo)

> Đây là tài liệu quy trình gốc. Mọi vai (Sếp, BA, Manager, Worker, khi mở rộng thêm) đọc file này trước khi làm. Luật cứng 0.6–0.20 nằm trong `ZCODE-QUY-TRINH.md`; file này mô tả **cách các vai phối hợp**, không trùng lặp nội dung luật.

## 1. Đội hình và ranh giới vai trò

| Vai | Prompt | Quyết cái gì | Không được đụng |
| --- | --- | --- | --- |
| Sếp | (người) | Định hướng, ủy quyền, giải vụ tắc, các việc trong mục "phải hỏi sếp" | Không can thiệp chi tiết vận hành |
| Anh BA | `prompts/ba.md` | Yêu cầu (R), tiêu chí nghiệm thu, ưu tiên giá trị, quyết định sản phẩm cùng Manager | Không chỉ đạo kỹ thuật, không giao WP, không đụng code |
| Cô cô Manager | `prompts/manager.md` | Cách làm: tách WP, giao việc, slot, gate, review, gộp develop | Không tự chế yêu cầu sản phẩm, không quyết AC thay BA |
| Worker | `prompts/worker.md` | Chi tiết triển khai code trong phạm vi WP | Không nhận việc ngoài spec/QUEUE, không tự nghiệm, không tự review |
| (mở rộng) QA/DevOps | thêm file prompt theo khung `worker.md` | theo phạm vi ghi trong prompt | — |

Ranh giới: **BA quyết cái gì đúng — Manager quyết cách làm cho trót — Worker làm — BA kiểm cái gì đúng.** Hai bên BA/Manager tranh chấp thì theo cơ chế quyết định mục 4.

## 2. Sơ đồ luồng công việc

```
Sếp ──mục tiêu/lời nói──▶ BA (viết R nháp)
                              │ làm rõ với Sếp (tối đa 2 lượt hỏi)
                              ▼
                          R = DUYỆT ──▶ Manager tách WP (0.19: WP chỉ từ R đã DUYỆT)
                              │               │ đặc tả Nxx → ZCODE-QUY-TRINH.md + QUEUE + TEAM-BOARD, commit develop
                              │               ▼
                              │         Worker nhận việc (được giao hoặc tự nhận 0.17)
                              │               │ câu hỏi nghiệp vụ → "CẦN BA: …" vào nhật ký
                              │               │ câu hỏi cách làm/kẹt máy → "CẦN CÔ CÔ: …" vào nhật ký
                              │               ▼
                              │         Worker tự chạy gate (0.15) → báo CHỜ REVIEW
                              │               │
                              │               ▼
                              │         Review code: worker rảnh (khác tác giả) → "REVIEW <tên>: ĐẠT"
                              │               ▼
                              │         Manager gộp --no-ff vào develop
                              │               ▼
                              └──▶ BA nghiệm thu nghiệp vụ theo từng AC (0.20)
                                      │ ĐẠT      → WP HOÀN THÀNH, R → HOÀN THÀNH, DONE 2 chữ ký
                                      │ KHÔNG ĐẠT → Manager mở WP sửa (đếm YÊU CẦU SỬA)
```

Luật ngắn để nhớ:

- **Không có R thì không có WP; không có WP thì không có code** (0.19). Việc nhỏ phụ kỹ thuật (cấu hình, dọn dẹp) được Manager lập WP trực tiếp nhưng phải ghi rõ "KHÔNG CẦN R — lý do" trong đặc tả.
- **Chưa qua review code không gộp; chưa qua nghiệm thu BA chưa gọi là HOÀN THÀNH** (0.20).
- Mọi câu hỏi đi qua **file**, ghi đúng mẫu `CẦN BA:` / `CẦN CÔ CÔ:` / `CẦN SẾP:` — không hỏi miệng, không chờ trả lời ngoài lượt.

## 3. Bản đồ file điều phối (trên nhánh develop)

| File | Chủ sở hữu | Nội dung |
| --- | --- | --- |
| `review/plan/QUY-TRINH-LAM-VIEC.md` | Sếp duyệt, BA giữ | Quy trình gốc (file này) |
| `review/plan/ZCODE-QUY-TRINH.md` | Manager | Luật cứng 0.6–0.20, đặc tả WP `### Nxx`, nhật ký nối cuối |
| `review/plan/YEU-CAU-NGHIEP-VU.md` | BA | Backlog yêu cầu `### Rxx` + AC |
| `review/plan/QUYET-DINH.md` | BA + Manager | Sổ quyết định `### Qxx`, sổ học hỏi |
| `review/plan/QUEUE.md` | Manager | Hàng đợi ưu tiên + snapshot trạng thái |
| `review/plan/MACHINE-SLOTS.md` | Manager | Lịch slot máy (XIN → ĐƯỢC → XONG) |
| `review/plan/TEAM-BOARD-2026-10.md` | Manager | Bảng đội; DONE cần 2 chữ ký |
| `review/plan/VI-PHAM-QUY-TRINH.md` | Manager | Sổ vi phạm, viện dẫn luật 0.x |
| `.team/` (ngoài git, gitignored) | tất cả, qua script | **Kênh tin nhanh**: `tasks/<worker>.md` (nguồn sự thật việc hiện tại của worker — Cô cô ghi), `board.log` + `post.sh` (bảng tin nối thêm), `status.sh` (heartbeat worker, quá 45 phút không đổi = treo), `out/` (báo cáo dự phòng khi worker không ghi được git). Board chỉ thông báo — bằng chứng chính thức vẫn trên git (`review/plan/evidence/`). |

Quy ước chung: ghi chú mới **nối cuối file**; `sed -n '/^### <ID>/,$p'` là lệnh đọc chuẩn; chỉ commit lên develop file thuộc phạm vi mình; **KHÔNG push**.

## 4. Cơ chế hỏi — học — quyết định cùng nhau

Sếp ủy quyền toàn quyền vận hành cho **BA + Manager** (2026-10-28), trừ danh mục "phải hỏi sếp" (push remote, xóa dữ liệu ghi hình, hạ tầng/stack sếp đang dùng, chi tiền, dữ liệu ra ngoài, thêm/bớt người, nâng framework, kill tiến trình — 0.18 luôn cấm).

- **Hỏi ai, hỏi kiểu gì:**
  - Nghiệp vụ, yêu cầu, AC, ưu tiên → `CẦN BA:` (worker/Manager hỏi, BA trả lời trong lượt).
  - Cách làm, slot, gate, gộp, kẹt máy → `CẦN CÔ CÔ:` (worker hỏi, Manager trả lời trong lượt).
  - Thuộc danh mục phải hỏi sếp, hoặc BA+Manager bất đồng sau 2 vòng → `CẦN SẾP:` ghi vào `QUYET-DINH.md` + nêu trong báo cáo gửi sếp.
- **Quyết định cùng nhau — `QUYET-DINH.md`:** BA mở `### Qxx` (Vấn đề | Đề xuất BA | Ý kiến Manager | Quyết định | Ai quyết | Lý do & giả định | Ảnh hưởng). Nhất trí → `ĐÃ QUYẾT (BA+Manager)`. Hai vòng chưa xong → `CẦN SẾP`. Việc gấp: `BA QUYẾT TẠM` hoặc `MANAGER QUYẾT TẠM`, bên kia có 1 lượt phản đối, không phản đối = chốt.
- **Học cùng nhau:** gặp domain/công nghệ lạ → Q dạng "HỌC", hai bên nghiên cứu timebox ≤10 phút mỗi lượt, ghi kết luận + nguồn. Hết timebox vẫn mù → hỏi sếp hoặc quyết theo giả định an toàn nhất, ghi rõ giả định.
- Quyết chốt không lật bằng miệng — muốn đổi mở Q mới. Giả định sai → mở Q mới, sửa R/WP liên quan, ghi bài học.

## 5. Nhịp làm việc

- **Mỗi lượt của mỗi vai** kết thúc bằng: file điều phối đã cập nhật + commit develop + báo cáo đúng mẫu prompt của vai đó (BA kèm bảng R + bảng Q; Manager kèm bảng task + snapshot; Worker kèm khối TRẠNG THÁI). Worker có kênh `.team` thì thêm heartbeat `status.sh` và báo kết quả bằng `post.sh`.
- **Heartbeat 45 phút**: trạng thái worker nằm ở `.team/status/<worker>.md` (ghi qua `status.sh`); quá 45 phút không đổi, Manager coi là treo và xử lý.
- **Trả lời trong lượt**: mọi `CẦN BA`/`CẦN CÔ CÔ` phải được trả lời ngay trong lượt của vai nhận; không trả lời được thì ghi `CẦN SẾP` hoặc trạng thái BLOCKED — cấm im lặng treo quá 30 phút không commit.
- **Hồi quy sau gộp**: Manager chịu trách nhiệm develop còn xanh sau mỗi lần merge; gãy → gỡ/khôi phục trước, làm rõ sau.

## 6. Thay đổi quy trình

Muốn sửa quy trình này hoặc luật cứng: mở Q vào `QUYET-DINH.md`, BA + Manager đồng thuận, nêu cho Sếp biết trong báo cáo; Sếp có quyền phủ quyết trong 1 lượt. Không ai sửa luật cứng lẻ tẻ bên ngoài cơ chế này.
