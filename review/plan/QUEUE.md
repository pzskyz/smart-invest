# QUEUE — hàng đợi ưu tiên

Snapshot trạng thái mới nhất luôn nằm ở đây (bảng ĐANG LÀM ở đầu). Worker rảnh nhận việc theo luật 0.17: ghi tên vào cột "Nhận bởi" rồi commit develop.

## ĐANG LÀM

| WP | Worker | Nguồn R | Loại | Trạng thái | Ghi chú |
| --- | --- | --- | --- | --- | --- |
| B3-N09 | baby3 | R12 | A | SẮP NHẬN (sau B3-N08b gộp `3f52878`) | UI Model Lab — chạy backtest + so sánh mô hình trên web; chờ R14 đặc tả |
| (baby2 rảnh) | baby2 | — | — | RẢNH — chờ việc mới | Có thể nhận WP UI Model Lab (B2-N10) hoặc R14-WP khi đặc tả sẵn |

## CHỜ NHẬN

| Ưu tiên | WP | Mô tả | Nhận bởi | Trạng thái |
| --- | --- | --- | --- | --- |
| P0 | R14-WP | Timeline sự kiện kinh tế-địa chính trị 5 năm — **R14 DUYỆT**, sếp gật "làm luôn" | baby2/baby3 | Chờ Cô cô lập đặc tả WP |
| P0 | B3-N10 (R16) | Backtest trọng số GRI khớp sụt giảm thật — **B3-N08b đã gộp → ĐỦ DATA, BA giao WP** | — | R16 đã DUYỆT; dataset VN 5 năm + 7 chỉ số Mỹ sẵn sàng |
| P1 | B3-N09b | (ĐÃ HOÀN THÀNH qua B2-N09 — gộp develop) | — | 7/8 chỉ số Mỹ (CPI FRED blocked, mệnh đề ngoại lệ) |
| P1 | B2-N10 | UI Model Lab / tính năng khác cho baby2 | — | Chờ quyết định Cô coco |
| P2 | R17 | Sentiment/tin tức trụ Tâm lý GRI (NHÁP, Phase 1) | — | Chờ R14 xong |
| CẦN SẾP | Q04(3) | Hợp đồng dữ liệu (chi tiền — chỉ cần trước public launch) | — | Đã nêu trong báo cáo |
| CẦN SẾP | Q04(4) | Cron tích lũy CafeF (dự phòng — có thể bỏ, FireAnt đủ sâu) | — | fireAnt API đủ 5 năm |

## HOÀN THÀNH (lưu vết)

| WP | Worker | Review | Kết quả |
| --- | --- | --- | --- |
| B2-N01 | baby2 | BA: ĐẠT | Gộp `660cde8` |
| B3-N01 | baby3 | BA: ĐẠT | WP tài liệu (evidence đã chép) |
| B3-N02 | baby3 | BA: ĐẠT | Gộp `fd1fc12`; rủi ro R-G1/R-G2/R-G3 ghi nhận |
| B3-N03 | baby3 | BA: ĐẠT | Gộp `952b033`; 0/6 có đủ 4 trụ → plan v0.3 |
| B2-N02 | baby2 | BA: ĐẠT (Cô coco tái hiện gate) | Gộp `5831be1`; monorepo + scaffold |
| B3-N04 | baby3 | BA: ĐẠT (mệnh đề ngoại lệ AC1) | Gộp `69997ab`; VN-Index 1 năm → R08 |
| B3-N05 | baby3 | BA: ĐẠT (AC2) | Gộp `dac2408`; proxy ETF duyệt Q04, không nguồn index ≥3 năm |
| B2-N03 | baby2 | BA: ĐẠT (Cô coco tái hiện gate) | Gộp `0efc664`; data model + si-postgres + Drizzle + CRUD test |
| B3-N06 | baby3 | BA: ĐẠT (mệnh đề ngoại lệ R07) | Gộp `0b41a0c`; DXY/Brent/WTI 3 năm daily; CPI/SBV blocked → 3 đề xuất |
| B2-N04 | baby2 | BA: ĐẠT (Cô coco tái hiện gate) | Gộp `fcfd5d6`; 12 endpoint REST API + zod + 23 test |
| B3-N07 | baby3 | BA: ĐẠT (sửa eslint lần 1) | Gộp `62c082d`; backtest engine core, 15 test, walk-forward |
| B2-N05 | baby2 | BA: ĐẠT (Cô coco tái hiện gate) | Gộp `0b6741b`; trang Assets UI + API client + 2 test |
| B3-N07b | baby3 | BA: ĐẠT (KET — bảng thử 11 cách) | Gộp `7a17aa5`; investing.com KHÔNG khả thi, giữ proxy ETF |
| B2-N06 | baby2 | BA: ĐẠT (Cô coco tái hiện gate) | Gộp `130ed49`; Dashboard tổng tài sản + hash route + 3 test |
| B2-N07 | baby2 | BA: ĐẠT (Cô coco tái hiện gate) | Gộp develop (merge 14:56); GET ?userId|?groupId + latestPrice + 5 test |
| B3-N08 | baby3 | BA: ĐẠT (sửa YEU-CAU-SUA lần 1/3) | Gộp `b6bcfbd`; goal-based planning + Monte Carlo + 29 test |
| B2-N08 | baby2 | BA: ĐẠT | Gộp `46818e3`; Dashboard ?userId + latestPrice, 4 test, gate xanh |
| B3-N08b | baby3 | BA: ĐẠT | Gộp `3f52878`; FireAnt VN-Index/VN30 5 năm (1454 phiên 2020-2025), token từ env |
| B2-N09 | baby2 | BA: ĐẠT (mệnh đề ngoại lệ AC1 — CPI FRED blocked) | Gộp `3f52878`; 7/8 chỉ số Mỹ+crypto 5 năm (S&P500/Dow/Nasdaq/Treas10Y/T-bill/Copper/BTC), tổng 1.5MB
