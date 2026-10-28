# QUEUE — hàng đợi ưu tiên

Snapshot trạng thái mới nhất luôn nằm ở đây (bảng ĐANG LÀM ở đầu). Worker rảnh nhận việc theo luật 0.17: ghi tên vào cột "Nhận bởi" rồi commit develop.

## ĐANG LÀM

| WP | Worker | Nguồn R | Loại | Trạng thái | Ghi chú |
| --- | --- | --- | --- | --- | --- |
| B2-N01 | baby2 | R01 | A | ĐANG LÀM | Nghiên cứu Investify — chưa có heartbeat sau 03:05, Cô cô theo dõi |
| B3-N02 | baby3 | R05 | A | ĐANG LÀM | POC nguồn dữ liệu giá — giao 03:2x |

## CHỜ NHẬN

| Ưu tiên | WP | Mô tả | Nhận bởi | Trạng thái |
| --- | --- | --- | --- | --- |
| P0 | B2-N02 | Khởi tạo monorepo + scaffold web/api (R03, stack Q02) | baby2 (sau B2-N01) | Chờ đặc tả trên develop |
| P0 | (WP kế) | Mô hình dữ liệu lõi Module A (R04) — lập đặc tả sau khi B2-N02 gộp | — | Chờ R03 gộp |
