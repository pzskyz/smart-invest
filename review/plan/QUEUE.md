# QUEUE — hàng đợi ưu tiên

Snapshot trạng thái mới nhất luôn nằm ở đây (bảng ĐANG LÀM ở đầu). Worker rảnh nhận việc theo luật 0.17: ghi tên vào cột "Nhận bởi" rồi commit develop.

## ĐANG LÀM

| WP | Worker | Nguồn R | Loại | Trạng thái | Ghi chú |
| --- | --- | --- | --- | --- | --- |
| B2-N02 | baby2 | R03 | A | ĐANG LÀM | Monorepo + scaffold web/api (stack Q02) — nhận 03:33 |
| B3-N04 | baby3 | R07 | A | ĐANG LÀM | Dataset lịch sử backtest GRI — giao 03:42 |

## CHỜ NHẬN

| Ưu tiên | WP | Mô tả | Nhận bởi | Trạng thái |
| --- | --- | --- | --- | --- |
| P0 | (WP R04) | Mô hình dữ liệu lõi Module A — lập đặc tả sau khi B2-N02 gộp | — | Chờ R03 gộp |

## HOÀN THÀNH (lưu vết)

| WP | Worker | Review | Kết quả |
| --- | --- | --- | --- |
| B2-N01 | baby2 | BA: ĐẠT | Gộp `660cde8` |
| B3-N01 | baby3 | BA: ĐẠT | WP tài liệu (evidence đã chép) |
| B3-N02 | baby3 | BA: ĐẠT | Gộp `fd1fc12`; rủi ro R-G1/R-G2/R-G3 ghi nhận |
| B3-N03 | baby3 | BA: ĐẠT | Gộp `952b033`; 0/6 có đủ 4 trụ → plan v0.3 |
