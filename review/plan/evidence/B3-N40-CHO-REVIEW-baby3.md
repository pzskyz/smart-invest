# B3-N40 — N7 p2 API life-stage + UI Hành trình sống — CHO-REVIEW (baby3)

- Nhánh: `fix/baby3-b3n40` — head `3da96d6` (rẽ từ develop `37f8ddf`, 1 commit 6 file 457+/2-).
- Chạy gate ngày 2026-11-17, đúng commit trên nhánh WP.

## AC đối chiếu

| AC | Bằng chứng | Kết quả |
|----|-----------|---------|
| AC1 API validate + shape | 400 age=999 ("age bắt buộc..."), 400 userId không uuid, 401 không token; 200 shape nguyên vẹn engine {currentAge, current, upcoming, passed, goals, source, disclaimer} — source/disclaimer ĐÚNG hằng engine (so sánh === LIFE_STAGE_SOURCE/DISCLAIMER); dependents=2 → goal dependents_fund; biên age 0 + 120 → 200 | ĐẠT |
| AC2 UI render từ response | GoalPlanner section data-testid=life-stage — input tuổi/người phụ thuộc → current "Đang đến"/upcoming "Sắp tới"/passed "Đã qua" + goals; source + disclaimer render TỪ RESPONSE (test khẳng định nội dung khớp fixture, KHÔNG hardcode); gọi đúng endpoint age=28 + userId scope | ĐẠT |
| AC3 điền form | Nút "Dùng mục tiêu này" → targetType 'amount' + horizon slider 5→2 năm (goal.horizonYears) + note ls-applied-note "Tích lũy chi phí cưới... 2 năm"; test khẳng định text slider + note | ĐẠT |
| AC4 ≥4 test | +7: api 3 (400×3+401 / shape+deny-list note / dependents+biên) + web 4 (render+endpoint, điền form, deny-list toàn section, age sai inline) | ĐẠT |
| AC5 gate + <800 + scope | api vitest 95/95 (92+3), web vitest 65/65 (61+4); tsc -b exit 0; eslint các file đổi exit 0; vite build OK 791ms; GoalPlanner 531 <800; scope đúng apps/api + apps/web (App.tsx 1 dòng truyền userId) | ĐẠT |

## Ghi chú

- Deny-list R13: test API khẳng định mọi goal.note không nêu "cổ phiếu/quỹ mở/bảo hiểm/crypto/bitcoin"; test UI khẳng định toàn section life-stage không chứa các từ này — KHÔNG khuyến nghị sản phẩm.
- Nút "Dùng mục tiêu này" map goal (targetType tài chính như wedding_fund) vào form Goal Planner: form dùng targetType "amount"/"return" (dạng đích) — nút đặt 'amount' + horizonYears = goal.horizonYears, note hiển thị để user tự điền số tiền. KHÔNG bịa số tiền (engine không cung cấp).
