# B3-N47 — Bộ L L2b stale trụ năm CPI — CHO-REVIEW (baby3)

- Nhánh: `fix/baby3-b3n47` — head commit code (rẽ từ develop `6602840`, 1 commit 2 file; gri.ts 453 + test 213 dòng).
- Chạy gate ngày 2026-11-21/22, đúng commit trên nhánh WP.

## AC đối chiếu

| AC | Bằng chứng | Kết quả |
|----|-----------|---------|
| AC1 trụ năm không stale khi có năm trước | inputs_macro='2024' + phiên 2026 → macro KHÔNG trong stalePillars + stale=false (test AC1); biên '2025' (đúng năm trước) và '2024' (grace +1) đều không stale; '2023' (< 2026−1−1) → stale | ĐẠT |
| AC2 trụ năm stale khi thiếu năm trước | inputs_macro='2024' + phiên 2030 → stale macro + staleDays = 6 (theo NĂM — test khẳng định không theo phiên); ghép phiên chấm cũ vẫn lấy max | ĐẠT |
| AC3 không regress trụ ngày | market/sentiment full-date giữ >3 phiên — test cũ gri-stale 13/13 + test mới 6 phiên khẳng định stalePillars ['gri'] thôi; api vitest FULL 113/113 (Postgres sống lại — chạy thật toàn suite lần đầu từ 17/11) | ĐẠT |
| AC4 UI nhãn đúng | stalePillars chỉ liệt kê trụ THẬT stale (macro năm stale đúng ngưỡng năm; market/sentiment theo phiên) — Dashboard/GriPage render từ stalePillars có sẵn (B3-N43) không đổi — nhãn tự đúng | ĐẠT |
| AC5 ≥6 test + gate + scope | +5 test (gộp file gri-stale.test.ts — tổng 14); api vitest 113/113 (108+5); tsc -b XANH, eslint XANH; gri.ts 453 <800; scope apps/api (computeGriStaleness — packages/backtest không đụng) | ĐẠT |

## Ghi chú thiết kế

- **Công thức trụ năm**: stale khi `asofYear < sessionYear − 1 − CPI_YEAR_GRACE` (CPI_YEAR_GRACE=1 export) — biên '2024'+phiên 2026: 2024 ≥ 2026−1−1=2024 → không stale (World Bank công bố 2025 trễ — hết nhiễu hằng ngày); '2024'+phiên 2030: 2024 < 2028 → stale, staleDays=6 năm.
- **Nguồn gốc VIỆC MỞ**: chạy thật 18:23 18/11 ghi inputs_macro='2024' → ngưỡng '>3 phiên' cũ đánh macro stale ~415 phiên vĩnh viễn — nhắc này khép.
