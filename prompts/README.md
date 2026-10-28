# Bộ prompt điều phối multi-agent — smart-invest

Hệ thống gồm **1 phiên AI làm Manager** (Cô cô) và **nhiều phiên AI làm worker**. Không ai nhắn tin trực tiếp cho ai: toàn bộ điều phối đi qua các file trong `review/plan/`, commit lên nhánh `develop`.

## Cấu trúc bộ prompt

| File | Dán vào đâu | Vai trò |
| --- | --- | --- |
| [prompts/manager.md](prompts/manager.md) | phiên Manager | Điều phối, tách WP, giao việc, cấp slot, gộp develop, ghi sổ vi phạm |
| [prompts/worker.md](prompts/worker.md) | mỗi phiên worker (điền mục 0 cho từng thằng) | Thực thi WP, tự nhận việc khi rảnh (0.17), tự chạy gate, xin slot |

Khung file điều phối đã tạo sẵn trong `review/plan/`:

- `ZCODE-QUY-TRINH.md` — luật cứng 0.6–0.18 + đặc tả WP (`### <ID>`) + VIỆC MỞ + nhật ký nối cuối file.
- `MACHINE-SLOTS.md` — lịch xin slot máy (build nặng/harness/chaos/soak phải có ĐƯỢC mới chạy).
- `TEAM-BOARD-2026-10.md` — bảng đội; DONE cần 2 chữ ký (người làm + người kiểm).
- `QUEUE.md` — hàng đợi ưu tiên + snapshot trạng thái.
- `VI-PHAM-QUY-TRINH.md` — sổ vi phạm, viện dẫn luật 0.x.

## Vòng vận hành

1. Sếp giao mục tiêu → Cô cô tách thành WP, viết đặc tả `### <ID>` nối vào `ZCODE-QUY-TRINH.md`, cập nhật `QUEUE` + `TEAM-BOARD`, commit develop, rồi đưa sếp lệnh:
   `git show develop:review/plan/ZCODE-QUY-TRINH.md | sed -n '/^### <ID>/,$p'` — dán cho worker.
2. Worker đọc spec → xin slot nếu việc nặng → code trong worktree riêng → tự chạy gate → nối nhật ký cuối file → báo `CHỜ REVIEW`.
3. Cô cô giao review cho worker rảnh (khác tác giả, 0.16). Có `REVIEW <tên>: ĐẠT` → merge `--no-ff` vào develop.
4. Định kỳ mỗi lượt: Cô cô quét nhánh worker (treo >30–45 phút → xử lý), kiểm ổ đĩa, cấp slot ngay trong lượt.

## Khởi động lần đầu

```bash
cd /Users/phipham/workspace/smart-invest
git init -b develop
git add prompts review/plan
git commit -m "docs: khởi tạo khung điều phối và bộ prompt Manager/worker"
# worktree điều phối riêng cho Manager (nhánh develop)
git worktree add .claude/worktrees/coco-develop develop
```

## Quy tắc vàng (đã viết cứng vào cả 2 prompt)

- **Không push** nếu sếp không bảo; không `--force`.
- **Không kill** phiên/tiến trình của worker (0.18) — job sai slot thì ghi nhận và chờ sếp.
- Không đụng hạ tầng dùng chung bằng `compose down`/`-v`/`rm`.
- Worker rảnh tự nhận việc (0.17); Manager phải giữ VIỆC MỞ luôn còn việc.
- Vi phạm → ghi sổ `VI-PHAM-QUY-TRINH.md`, không nhắc miệng.
- Khi chuyển sang dự án/stack khác: thay các mục `[CẤU HÌNH]` trong `prompts/manager.md` (repo, hạ tầng, gate, lệnh build, quota) và mục 0 trong `prompts/worker.md`.
