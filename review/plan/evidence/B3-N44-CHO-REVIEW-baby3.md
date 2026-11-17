# B3-N44 — Bộ L WP-b L3 parity — CHO-REVIEW (baby3)

- Nhánh: `fix/baby3-b3n44` — head `a7a7a4e` (rẽ từ develop `cdab96b`, 1 commit 8 file 450+/71-).
- Chạy gate ngày 2026-11-18, đúng commit trên nhánh WP.

## AC đối chiếu

| AC | Bằng chứng | Kết quả |
|----|-----------|---------|
| AC1 hàm chung + CPI Vĩ mô | `buildGriFactors(serieses, referenceAsset?)` export engine — runGriBacktest refactor gọi (bỏ inline CPI block B2-N15 giữ nguyên hành vi ref-grid); runGriDaily gọi cùng hàm (bỏ inline factorForPillar block). Test engine: có CPI → macro ≠ factorForPillar thuần (different > 0); không CPI → macro y hệt thuần (backward compatible B2-N10); runGriDaily inputs_macro tính cả CPI | ĐẠT |
| AC2 parity ngày D | Fixture tmpdir synthetic determinstic 13 giá × 120 phiên (cú sụt 11% giữa chuỗi) + CPI annual 2 ticker; runGriDaily(data-daily) ngày D vs scoreDaily(buildGriFactors(loadCsvDir(data-bt), "VNINDEX"), officialGriWeights()) ngày D — `toBeCloseTo(row.gri, 8)` khớp tuyệt đối; runGriBacktest public chạy OK cùng config (row label khớp). KHÔNG DB | ĐẠT |
| AC3 nhãn f1 từ cấu hình chạy | GRI_MODEL hằng engine {label "3-trụ MVP 43,75/31,25/25/0/0", weights === CANDIDATE_WEIGHTS entry, f1 0.75, f1Source plan v0.6} + officialGriWeights(); snapshot trả model từ hằng (test === GRI_MODEL); GriPage render `f1=${model.f1.toFixed(2)}` — test: response model f1 0.61 → nhãn "f1=0.61" KHÔNG còn ".75," gõ tay; response thiếu model → "f1=?" (không bịa); test cũ nhãn cập nhật theo hành vi mới (fixture có model f1 0.75) | ĐẠT |
| AC4 ≥6 test + gate + scope | +10 test: engine 3 (CPI gộp/backward-compat/deterministic/GRI_MODEL) + api parity 4 (parity 1e-8 + inputs_* backward-compat deep-equal + model snapshot + fixture 15 file) + web 1 (label động + missing-model); backtest vitest 112/112 (109+3), web vitest 73/73 (72+1), api gri-parity 4/4 (BỎ api suite DB — Postgres chết, fixture tmpdir per spec); tsc -b XANH; eslint XANH; vite build OK 794ms; file lớn nhất gri-backtest 602 <800; scope packages/backtest + apps/api + apps/web | ĐẠT |

## Ghi chú

- Backward-compat CSV GRI: runGriDaily ghi tiếp cột inputs_* B3-N43 (test đọc ngược readGriSnapshot deep-equal gri/date); model KHÔNG ghi CSV — nằm trong snapshot response.
- Parity dùng "chuỗi backtest" = đúng 2 lệnh runGriBacktest chạy nội bộ (buildGriFactors + scoreDaily) — runGriBacktest public không expose daily chain (GriBacktestRow aggregate từ B2-N10 — giữ nguyên shape); test khẳng định thêm runGriBacktest public chạy OK với config chính thức.
- KHÔNG đụng NotificationCenter/griBand (chốt B3-N45); KHÔNG chi tiền (CPI World Bank free có sẵn).
