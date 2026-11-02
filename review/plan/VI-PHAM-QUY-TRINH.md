# VI-PHAM-QUY-TRINH — sổ vi phạm

Ghi khi worker vi phạm luật 0.x. Viện dẫn đúng luật, kèm bằng chứng (hash commit, log, lệnh, PID). WP bị YÊU CẦU SỬA quá 3 lần → Manager giao người khác.

| Ngày giờ | Worker | Vi phạm | Luật | Bằng chứng | Hậu quả |
| --- | --- | --- | --- | --- | --- |
| | | | | | |
- **2026-11-03 01:12 — baby2: vi phạm luật heartbeat lần 2** (lượt ghi cờ Coordinator). Heartbeat cuối 01:43 02/11 — 25h+ không đổi (giờ 01:09 03/11). Chuỗi: nhắc lần 1 22:55 02/11 (post YEU-CAU-SUA trên board + tasks) → lặp lần 2 → viện dẫn luật 45 phút (ZCODE-QUY-TRINH mục 0). KHÔNG kill phiên (luật 0.18). Xử lý: (1) B2-N15 (rerun GRI) **chuyển sang baby3** (rảnh, từng làm engine B3-N07/B3-N08/B3-N11 — phù hợp); (2) baby2 khi sống lại → post XIN-VIEC + heartbeat đều, KHÔNG tự nhận việc; (3) nếu baby2 lặp treo lần 3 sau này → xem xét phiên worker có lỗi thời gian hệ thống (status.sh TIME hiển thị lệch đã biết) — Coordinator sẽ kiểm tra môi trường worker trước khi đánh giá thêm.
