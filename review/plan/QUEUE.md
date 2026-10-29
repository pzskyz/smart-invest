# QUEUE — hàng đợi ưu tiên

Snapshot trạng thái mới nhất luôn nằm ở đây (bảng ĐANG LÀM ở đầu). Worker rảnh nhận việc theo luật 0.17: ghi tên vào cột "Nhận bởi" rồi commit develop.

## ĐANG LÀM

| WP | Worker | Nguồn R | Loại | Trạng thái | Ghi chú |
| --- | --- | --- | --- | --- | --- |
| B2-N03 | baby2 | R04 | B | ĐANG LÀM | Data model + si-postgres đã dựng (container lên 5533) + port 3001 — heartbeat 06:47, theo dõi |
| B3-N06 | baby3 | R09 | A | ĐANG LÀM — giao 07:15 | Dataset vĩ mô tần suất cao (CPI GSO/SBV/DXY/dầu) |

## CHỜ NHẬN

| Ưu tiên | WP | Mô tả | Nhận bởi | Trạng thái |
| --- | --- | --- | --- | --- |
| P0 | (WP baby2 kế) | Module A CRUD API + UI nhập liệu (A1+A2) — lập đặc tả sau khi B2-N03 gộp | baby2 | Chờ R04 gộp |
| P1 | B3-N07 | Backtest engine core (R10 — chỉ đạo sếp: Model Lab) | baby3 (sau B3-N06) | Đặc tả đã trên develop |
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
