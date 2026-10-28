# Bộ prompt điều phối multi-agent — smart-invest

Hệ thống gồm **1 phiên AI làm BA (Anh BA)**, **1 phiên AI làm Manager (Cô cô)** và **nhiều phiên AI làm worker**. Không ai nhắn tin trực tiếp cho ai: toàn bộ điều phối, hỏi đáp và quyết định đi qua các file trong `review/plan/`, commit lên nhánh `develop`.

**Quy trình gốc mà mọi vai phải theo: [review/plan/QUY-TRINH-LAM-VIEC.md](../review/plan/QUY-TRINH-LAM-VIEC.md)** — mở file này trước, các prompt chỉ là "nhân cách hóa" quy trình đó cho từng vai.

## Cấu trúc bộ prompt

| File | Dán vào đâu | Vai trò |
| --- | --- | --- |
| [prompts/ba.md](prompts/ba.md) | phiên BA | Viết/giữ yêu cầu R + AC, quyết định sản phẩm cùng Manager, nghiệm thu nghiệp vụ |
| [prompts/manager.md](prompts/manager.md) | phiên Manager | Điều phối, tách WP từ R, giao việc, cấp slot, gộp develop, ghi sổ vi phạm |
| [prompts/worker.md](prompts/worker.md) | mỗi phiên worker (điền mục 0 cho từng thằng) | Thực thi WP, tự nhận việc khi rảnh (0.17), tự chạy gate, xin slot |

Ranh giới: **BA quyết cái gì đúng — Manager quyết cách làm cho trót — Worker làm — BA kiểm cái gì đúng.**

## File điều phối (đã tạo khung sẵn trong `review/plan/`)

- `QUY-TRINH-LAM-VIEC.md` — quy trình gốc, sơ đồ luồng, cơ chế hỏi/học/quyết định. **Đọc đầu tiên.**
- `ZCODE-QUY-TRINH.md` — luật cứng 0.6–0.20 + đặc tả WP (`### Nxx`) + VIỆC MỞ + nhật ký nối cuối file.
- `YEU-CAU-NGHIEP-VU.md` — backlog yêu cầu `### Rxx` của BA (0.19: WP chỉ từ R đã DUYỆT).
- `QUYET-DINH.md` — sổ quyết định BA + Manager (`### Qxx`) + sổ học hỏi.
- `MACHINE-SLOTS.md` — lịch slot máy (XIN → ĐƯỢC → XONG).
- `TEAM-BOARD-2026-10.md` — bảng đội; DONE cần 2 chữ ký (người làm + người kiểm).
- `QUEUE.md` — hàng đợi ưu tiên + snapshot trạng thái.
- `VI-PHAM-QUY-TRINH.md` — sổ vi phạm, viện dẫn luật 0.x.

## Vòng vận hành

1. Sếp nói mục tiêu (miệng hoặc ghi vào mục "VIỆC MỚI TỪ SẾP" của `YEU-CAU-NGHIEP-VU.md`) → **BA** viết R nháp, làm rõ sếp tối đa 2 lượt, chốt R = DUYỆT.
2. **Manager** tách R thành WP (0.19), viết đặc tả `### Nxx` nối vào `ZCODE-QUY-TRINH.md`, cập nhật `QUEUE` + `TEAM-BOARD`, commit develop, đưa sếp lệnh dán cho worker:
   `git show develop:review/plan/ZCODE-QUY-TRINH.md | sed -n '/^### <ID>/,$p'`
3. **Worker** đọc spec → xin slot nếu việc nặng → code worktree riêng → hỏi nghiệp vụ bằng `CẦN BA:` / hỏi cách làm bằng `CẦN CÔ CÔ:` trong nhật ký → tự chạy gate → nối nhật ký → báo `CHỜ REVIEW`.
4. Review code: worker rảnh (khác tác giả) ghi `REVIEW <tên>: ĐẠT` → **Manager** gộp `--no-ff` vào develop → WP chuyển **CHỜ NGHIỆM THU**.
5. **BA nghiệm thu** từng AC trên bằng chứng thật (0.20): `BA NGHIỆM THU: ĐẠT` → WP HOÀN THÀNH, DONE 2 chữ ký; `KHÔNG ĐẠT` → Manager mở WP sửa.
6. Định kỳ mỗi lượt: Manager quét nhánh worker (treo >30–45 phút → xử lý), kiểm ổ đĩa, cấp slot ngay trong lượt; cả BA lẫn Manager trả lời mọi `CẦN BA`/`CẦN CÔ CÔ` trong lượt.

## Hỏi — học — quyết định (khi gặp vấn đề)

- Câu hỏi và quyết định đều **ghi ra file** theo mẫu đúng: nghiệp vụ → `CẦN BA:`, cách làm → `CẦN CÔ CÔ:`, tranh chấp/lựa chọn lớn → `### Qxx` trong `QUYET-DINH.md` (Vấn đề | Đề xuất BA | Ý kiến Manager | Quyết định | Ai quyết | Lý do & giả định | Ảnh hưởng).
- Sếp **ủy quyền toàn quyền vận hành** cho BA + Manager. Nhất trí → `ĐÃ QUYẾT (BA+Manager)`; bất đồng 2 vòng → `CẦN SẾP`; việc gấp → quyết tạm, bên kia có 1 lượt phản đối.
- Domain/công nghệ lạ → Q dạng "HỌC", hai bên nghiên cứu timebox ≤10 phút mỗi lượt; hết timebox vẫn mù thì hỏi sếp hoặc quyết theo giả định an toàn nhất và ghi rõ giả định.

## Khởi động lần đầu

```bash
cd /Users/phipham/workspace/smart-invest
git init -b develop
git add prompts review/plan
git commit -m "docs: khởi tạo quy trình BA-Manager-worker và bộ prompt"
# worktree điều phối riêng cho Manager (nhánh develop)
git worktree add .claude/worktrees/coco-develop develop
```

Sau đó dán prompt cho từng phiên: `ba.md` → phiên BA; `manager.md` → phiên Manager; `worker.md` (điền mục 0: tên, worktree, nhánh, điểm yếu đã ghi sổ) → mỗi phiên worker.

## Quy tắc vàng (đã viết cứng vào cả 3 prompt)

- **Không có R thì không có WP; không có WP thì không có code** (0.19); **chưa qua review code không gộp, chưa qua nghiệm thu BA chưa gọi HOÀN THÀNH** (0.20).
- **Không push** nếu sếp không bảo; không `--force`.
- **Không kill** phiên/tiến trình của worker (0.18) — job sai slot thì ghi nhận và chờ sếp.
- Không đụng hạ tầng dùng chung bằng `compose down`/`-v`/`rm`.
- Worker rảnh tự nhận việc (0.17); Manager giữ VIỆC MỞ luôn còn việc.
- Vi phạm → ghi sổ `VI-PHAM-QUY-TRINH.md`, không nhắc miệng.
- Khi chuyển sang dự án/stack khác: thay các mục `[CẤU HÌNH]` trong `prompts/manager.md` và `prompts/ba.md`, mục 0 trong `prompts/worker.md`.
