# QUEUE — hàng đợi ưu tiên

Snapshot trạng thái mới nhất luôn nằm ở đây (bảng ĐANG LÀM ở đầu). Worker rảnh nhận việc theo luật 0.17: ghi tên vào cột "Nhận bởi" rồi commit develop.

## ĐANG LÀM

| WP | Worker | Nguồn R | Loại | Trạng thái | Ghi chú |
| --- | --- | --- | --- | --- | --- |
| B3-N09 | baby3 | R12 | A | HOÀN THÀNH — gộp 78809f5, BA nghiệm thu ĐẠT | UI Model Lab đã gộp; baby3 rảnh chờ WP kế |
| R17a | baby2 | R17 | A | ĐANG LÀM — baby2 nhận 11:07 hôm qua, heartbeat chờ cron kế | Thu data trụ Tâm lý GRI: CafeF RSS + khối ngoại HOSE; KHÔNG LLM (R17b chờ sếp duyệt chi phí Q04) |

## CHỜ NHẬN

| Ưu tiên | WP | Mô tả | Nhận bởi | Trạng thái |
| --- | --- | --- | --- | --- |
| P1 | B2-N11 | Giá crypto thật từ CoinGecko free (mở rộng fetchQuoteMultiSource) | baby2 | Đặc tả sẵn — baby2 nhận sau R17a |
| P2 | B2-N12 | Khai thác tối đa nguồn public free: CafeF full-board cache + crypto history + CPI World Bank + Yahoo VND=X/GC=F/^VIX | baby2 | Đặc tả sẵn (Cô cô đã test endpoint 31/10) — sau B2-N11 |
| P2 | B3-N09b | Timeline annotation — gắn events R14 lên equity curve Model Lab (bonus B3-N09 chưa làm) | baby3 | Đã giao 07:45 |
| P3 | R17b | LLM sentiment scoring 0–1 + tích hợp GRI engine | — | SẾP CHỈ ĐẠO 31/10: chưa có tiền — dùng free; LLM scoring để backlog, không giao |
| ĐÃ ĐÓNG | Q04(3) | Hợp đồng dữ liệu chi tiền | — | Sếp chỉ đạo 31/10: "chưa có tiền — tận dụng nguồn free" → đóng đến khi public launch reconsider (QUYET-DINH.md Q04 cập nhật 4) |
| ĐÃ ĐÓNG | Q04(4) | Cron tích lũy CafeF | — | Bỏ (FireAnt đủ sâu) |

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
| R14-WP | baby3 | BA: ĐẠT | Gộp `9896f48`; 38 sự kiện kinh tế-địa chính trị 5 năm, 6 cột, 6 region |
| B2-N10 | baby2 | BA: ĐẠT | Gộp `fe9fa40`; backtest trọng số GRI khớp sụt giảm thật; 4 bộ × 3 ngưỡng; f1=.600 cao nhất (bộ 3-trụ MVP ngưỡng 26); 33/33 backtest test |
| B3-N09 | baby3 | BA: ĐẠT (Cô cô tái hiện gate + fix csv-loader sau gộp) | Gộp `78809f5`; UI Model Lab form backtest + POST /api/backtest/run + disclaimer; vitest web 9/9; API thật CAGR 11.47% VN-Index 2024 |
