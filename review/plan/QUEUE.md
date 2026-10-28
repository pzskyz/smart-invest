# QUEUE — hàng đợi ưu tiên

Snapshot trạng thái mới nhất luôn nằm ở đây (bảng ĐANG LÀM ở đầu). Worker rảnh nhận việc theo luật 0.17: ghi tên vào cột "Nhận bởi" rồi commit develop.

## ĐANG LÀM

| WP | Worker | Nguồn R | Loại | Trạng thái | Ghi chú |
| --- | --- | --- | --- | --- | --- |
| B2-N01 | baby2 | R01 | A | ĐANG LÀM | Nghiên cứu deep-dive Investify |
| B3-N01 | baby3 | R02 | A | ĐANG LÀM | Soát product-plan v0.1 |

## CHỜ NHẬN

| Ưu tiên | WP | Mô tả | Nhận bởi | Trạng thái |
| --- | --- | --- | --- | --- |
| — | — | (trống — Manager lập WP mới sau khi Q02 chốt stack) | — | — |
