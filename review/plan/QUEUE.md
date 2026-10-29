# QUEUE — hàng đợi ưu tiên

Snapshot trạng thái mới nhất luôn nằm ở đây (bảng ĐANG LÀM ở đầu). Worker rảnh nhận việc theo luật 0.17: ghi tên vào cột "Nhận bởi" rồi commit develop.

## ĐANG LÀM

| WP | Worker | Nguồn R | Loại | Trạng thái | Ghi chú |
| --- | --- | --- | --- | --- | --- |
| B2-N04 | baby2 | R03 | B | ĐANG LÀM — giao 09:30 | CRUD REST API Module A (12 endpoint + zod + fastify.inject) |
| B3-N07 | baby3 | R10 | A | ĐANG LÀM — giao 09:35 | Backtest engine core (Module E1 — thuần TS, không DB) |

## CHỜ NHẬN

| Ưu tiên | WP | Mô tả | Nhận bởi | Trạng thái |
| --- | --- | --- | --- | --- |
| P0 | B3-N07b | Thử investing.com cho VN-Index/VN30 ≥3 năm (sếp chỉ nguồn — Q04) | baby3 (ngay sau B3-N07) | Đặc tả đã trên develop |
| P2 | B2-N05 | Module A UI nhập liệu (sau B2-N04 API sẵn) | baby2 (sau B2-N04) | Chờ API xong |
| P3 | B3-N08 | Mô hình goal-based + Monte Carlo (R11 — sau B3-N07) | baby3 (sau B3-N07b) | Chờ engine core xong |
| CẦN SẾP | Q04 | Duyệt key free FireAnt/AlphaVantage; hợp đồng dữ liệu; cron tích lũy CafeF | — | Đã nêu trong báo cáo |

## HOÀN THÀNH (lưu vết)

| WP | Worker | Review | Kết quả |
| --- | --- | --- | --- |
| B2-N01 | baby2 | BA: ĐẠT | Gộp `660cde8` |
| B3-N01 | baby3 | BA: ĐẠT | WP tài liệu (evidence đã chép) |
| B3-N02 | baby3 | BA: ĐẠT | Gộp `fd1fc12`; rủi ro R-G1/R-G2/R-G3 ghi nhận |
| B3-N03 | baby3 | BA: ĐẠT | Gộp `952b033`; 0/6 có đủ 4 trụ → plan v0.3 |
| B2-N02 | baby2 | BA: ĐẠT (tái hiện gate) | Gộp `5831be1` |
| B3-N04 | baby3 | BA: ĐẠT (mệnh đề ngoại lệ AC1) | Gộp `69997ab`; VN-Index 1 năm → R08 |
| B3-N05 | baby3 | BA: ĐẠT (AC2) | Gộp `dac2408`; proxy ETF duyệt Q04 |
| B2-N03 | baby2 | BA: ĐẠT (Cô cô tái hiện gate) | Gộp `0efc664`; data model + si-postgres + Drizzle + CRUD test |
| B3-N06 | baby3 | BA: ĐẠT (mệnh đề ngoại lệ R07) | Gộp `0b41a0c`; DXY/Brent/WTI 3 năm daily; CPI/SBV blocked → 3 đề xuất |
