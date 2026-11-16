# B3-N38 — H3 nhắc định giá lại + modal revaluation — CHO-REVIEW (baby3)

- Nhánh: `fix/baby3-b3n38` — head `21ef41b` (rẽ từ develop `9c741aa`, 1 commit 5 file 574+/1-).
- Chạy gate ngày 2026-11-14, đúng commit trên nhánh WP.

## AC đối chiếu

| AC | Bằng chứng | Kết quả |
|----|-----------|---------|
| AC1 reminders đúng | Mốc = MAX(transaction type 'revaluation') fallback item.created_at; overdue = daysSince > 180 (VALUATION_CYCLE_DAYS). Test DB thật: stale (created_at 2026-01-01, không reval) → overdue true; fresh (reval 10 ngày) → daysSince=10, overdue false — CHỨNG MINH mốc là revaluation không phải created_at; fixed (reval 175 ngày) → false; item 'auto' bị lọc khỏi danh sách | ĐẠT |
| AC2 scope + disclaimer | 400 uuid sai / 401 không token; test scope: manual item user khác KHÔNG lọt (user kia thấy đúng 1 item của họ); user không manual → reminders []; disclaimer "Nhắc định giá chỉ mang tính tham khảo — KHÔNG phải khuyến nghị đầu tư." + ghi "KHÔNG gửi email/push" trên UI | ĐẠT |
| AC3 modal hoạt động | Nút "Định giá lại" → modal (data-testid=reval-modal) nhập tổng giá trị → POST /api/asset-items/:id/transactions type 'revaluation' qty=1 date hôm nay (route + CreateTransactionSchema CÓ SẴN — spec cho phép đối chiếu; KHÔNG thêm endpoint mới); test khẳng định fetch URL đúng item + body {type:'revaluation', qty:'1', price:'70000000'}; giá sai (≤0/không số) → lỗi inline; Hủy đóng modal; submit xong nạp lại reminders | ĐẠT |
| AC4 ≥6 test | +6: api 4 (400+401 / overdue đúng+auto lọc / scope / rỗng) + web 2 (overdue amber + modal POST body + không crash khi rỗng) | ĐẠT |
| AC5 gate + <800 + scope | api vitest 92/92 (88+4), web vitest 61/61 (59+2); `tsc -b` exit 0; eslint các file đổi exit 0; vite build OK 802ms; Dashboard.tsx 759 + test 198+... file lớn nhất 759 <800; scope đúng apps/api + apps/web (KHÔNG đụng packages) | ĐẠT |

## Ghi chú

- POST revaluation dùng lại route CRUD transaction có sẵn (`moduleA.ts` POST /api/asset-items/:id/transactions — CreateTransactionSchema đã nhận 'revaluation' từ schema 0000) — spec item 2 ghi "worker đối chiếu routes hiện có; nếu chưa có POST revaluation → thêm route nhỏ": đã đối chiếu, KHÔNG cần thêm.
- qty=1 + price=tổng giá trị: revaluation ghi "giá trị mới của toàn tài sản" (1 đơn vị), không phải giá đơn vị — modal ghi rõ nhãn.
- In-app only: không đụng launchd/cron/email — đúng luật KHÔNG tự kích hoạt.
