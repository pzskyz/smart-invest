# QUEUE — hàng đợi ưu tiên

Snapshot trạng thái mới nhất luôn nằm ở đây (bảng ĐANG LÀM ở đầu). Worker rảnh nhận việc theo luật 0.17: ghi tên vào cột "Nhận bởi" rồi commit develop.

## ĐANG LÀM

| WP | Worker | Nguồn R | Loại | Trạng thái | Ghi chú |
| --- | --- | --- | --- | --- | --- |
| B3-N08b | baby3 | R08 | A | ĐANG LÀM — giao 15:15 | FireAnt API: lấy VN-Index/VN30 thật **5 năm** (2020-01-01→2025-10-29, limit=1500) + CSV, token từ env var |
| B2-N09 | baby2 | R15 | A | ĐANG LÀM — giao 15:20 | Thu 8 chỉ số Mỹ+kim loại+crypto 5 năm (R15 — Yahoo ^GSPC/^DJI/^IXIC/^TNX/^IRX/HG=F/BTC-USD/CPI) |

**B2-N08 ĐÃ GỘP** `46818e3` (BA nghiệm thu ĐẠT — Dashboard ?userId + latestPrice, gate xanh).
**B3-N08 ĐÃ GỘP** `b6bcfbd` (BA nghiệm thu ĐẠT — goal-plan.ts Monte Carlo 29/29 test, cherry-pick 4 file).

## CHỜ NHẬN

| Ưu tiên | WP | Mô tả | Nhận bởi | Trạng thái |
| --- | --- | --- | --- | --- |
| P0 | B3-N10 (R16) | Backtest trọng số GRI khớp sụt giảm thật — **CHỜ B3-N08b gộp** rồi BA giao WP (sếp dặn "việc kia chờ rồi tiếp tục") | — | R16 đã DUYỆT, chờ data FireAnt 5 năm |
| P1 | B3-N09b | Thu 8 chỉ số Mỹ+kim loại+crypto 5 năm (R15 — sếp: bộ đa dạng → mô hình chuẩn xác) | baby3 (sau B3-N08b, song song B3-N09) | Đặc tả R15 đã DUYỆT trên develop |
| P1 | R14-WP | Timeline sự kiện kinh tế-địa chính trị 5 năm — **DUYỆT** (sếp gật "làm luôn") | baby3 (sau B3-N08b) | R14 đã DUYỆT, chờ Cô cô lập đặc tả WP |
| P1 | B3-N09 | UI Model Lab — chạy backtest + so sánh mô hình trên web (R12) | baby3 (sau B3-N08b + R14) | Chờ goal-based + data + R14(R10 AC5) xong |
| P2 | R17 | Sentiment/tin tức trụ Tâm lý GRI (NHÁP, Phase 1) | — | BA soạn xong, chờ data giá + R14 xong rồi duyệt |
| CẦN SẾP | Q04(3) | Hợp đồng dữ liệu (chi tiền — chỉ cần trước public launch) | — | Đã nêu trong báo cáo |
| CẦN SẾP | Q04(4) | Cron tích lũy CafeF (dự phòng — có thể bỏ, FireAnt đủ sâu) | — | fireAnt API đủ 5 năm |

## HOÀN THÀNH (lưu vết)

| WP | Worker | Review | Kết quả |
| --- | --- | --- | --- |
| B2-N01 | baby2 | BA: ĐẠT | Gộp `660cde8` |
| B3-N01 | baby3 | BA: ĐẠT | WP tài liệu (evidence đã chép) |
| B3-N02 | baby3 | BA: ĐẠT | Gộp `fd1fc12`; rủi ro R-G1/R-G2/R-G3 ghi nhận |
| B3-N03 | baby3 | BA: ĐẠT | Gộp `952b033`; 0/6 có đủ 4 trụ → plan v0.3 |
| B2-N02 | baby2 | BA: ĐẠT (Cô cô tái hiện gate) | Gộp `5831be1`; monorepo + scaffold |
| B3-N04 | baby3 | BA: ĐẠT (mệnh đề ngoại lệ AC1) | Gộp `69997ab`; VN-Index 1 năm → R08 |
| B3-N05 | baby3 | BA: ĐẠT (AC2) | Gộp `dac2408`; proxy ETF duyệt Q04, không nguồn index ≥3 năm |
| B2-N03 | baby2 | BA: ĐẠT (Cô cô tái hiện gate) | Gộp `0efc664`; data model + si-postgres + Drizzle + CRUD test |
| B3-N06 | baby3 | BA: ĐẠT (mệnh đề ngoại lệ R07) | Gộp `0b41a0c`; DXY/Brent/WTI 3 năm daily; CPI/SBV blocked → 3 đề xuất |
| B2-N04 | baby2 | BA: ĐẠT (Cô cô tái hiện gate) | Gộp `fcfd5d6`; 12 endpoint REST API + zod + 23 test |
| B3-N07 | baby3 | BA: ĐẠT (sửa eslint lần 1) | Gộp `62c082d`; backtest engine core, 15 test, walk-forward |
| B2-N05 | baby2 | BA: ĐẠT (Cô cô tái hiện gate) | Gộp `0b6741b`; trang Assets UI + API client + 2 test |
| B3-N07b | baby3 | BA: ĐẠT (KET — bảng thử 11 cách) | Gộp `7a17aa5`; investing.com KHÔNG khả thi, giữ proxy ETF |
| B2-N06 | baby2 | BA: ĐẠT (Cô cô tái hiện gate) | Gộp `130ed49`; Dashboard tổng tài sản + hash route + 3 test |
| B2-N07 | baby2 | BA: ĐẠT (Cô cô tái hiện gate) | Gộp develop (merge 14:56); GET ?userId|?groupId song song + latestPrice + 5 test mới |
| B3-N08 | baby3 | BA: ĐẠT (sửa YEU-CAU-SUA lần 1/3) | Gộp `b6bcfbd`; goal-based planning + Monte Carlo + 29 test |
| B2-N08 | baby2 | BA: ĐẠT | Gộp `46818e3`; Dashboard ?userId + latestPrice, 4 test, gate xanh |
