# B3-N39 — CHO-REVIEW — N7 phần 1: Life-stage timeline — data + engine gợi ý mục tiêu

Worker: baby3 · Ngày: 2026-11-16
Commit code: **79161a1** trên nhánh `fix/baby3-b3n39` (rẽ từ develop `49f61b4`)
3 file packages/backtest: `src/life-stage.ts` (230 dòng) + `test/life-stage.test.ts`
(123 dòng) + `src/index.ts` (+11 export) — 363 insertions.

## Nội dung (đối chiếu đặc tả `review/plan/baby3-QUY-TRINH.md ### B3-N39`)

1. **Data** `LIFE_STAGES` — 8 mốc sống VN (≥7 AC1):
   | id | label | ageRange | goals |
   | --- | --- | --- | --- |
   | career_start | Bắt đầu đi làm | 23-25 | emergency_fund (1y) |
   | marriage | Cưới | 27-30 | wedding_fund (2y) |
   | first_child | Sinh con đầu lòng | 28-32 | child_birth_fund (2y) |
   | home_purchase | Mua nhà | 30-35 | home_down_payment (5y) |
   | child_primary_school | Con vào lớp 1 | 32-40 | education_primary (5y) |
   | financial_independence | Giai đoạn tích lũy tự do tài chính | 45-55 | financial_independence (10y) |
   | child_university | Con vào đại học | 46-52 | education_university (5y) |
   | retirement | Nghỉ hưu | 58-62 | retirement_fund (5y) |
   Nguồn: `LIFE_STAGE_SOURCE` = "Chuẩn văn hóa VN tham khảo — user tự chỉnh theo hoàn cảnh." +
   `LIFE_STAGE_DISCLAIMER` = "Chỉ mục tiêu tài chính theo mốc sống — KHÔNG khuyến nghị sản phẩm đầu tư."
2. **Engine** `suggestLifeStageGoals(currentAge, dependents?)`: trả
   `{current, upcoming (gần nhất trước), passed (gần nhất trước), goals (mốc
   current + upcoming start ≤ age+5), dependents, currentAge, disclaimer, source}`.
   dependents ≥ 1 → thêm goal `dependents_fund` (quỹ dự phòng người phụ thuộc,
   note chứa số). Idempotent (JSON equal). Biên: age ngoài 0-120 throw Error;
   age 22 → current null/passed []; age 70 → goals [].
3. **AC3 — không sản phẩm**: hằng `FINANCIAL_TARGET_TYPES` 9 mã mục tiêu tài
   chính (emergency_fund, wedding_fund, child_birth_fund, home_down_payment,
   education_primary, education_university, retirement_fund,
   financial_independence, dependents_fund); test deny-list quét data + output
   nhiều độ tuổi khẳng định không chứa "cổ phiếu/quỹ mở/bảo hiểm đầu tư/crypto/
   chứng khoán/trái phiếu doanh nghiệp/gold". KHÔNG UI/API — WP kế.

## AC

- **AC1** ≥7 mốc VN — 8 mốc, test khẳng định count + id duy nhất + ageRange
  (18 ≤ start < end ≤ 70) + mỗi mốc ≥1 goal + nguồn/disclaimer đúng.
- **AC2** engine theo age — test age 29 (current cưới/sinh con, passed có
  career_start, upcoming có home_purchase, upcoming sort tăng); goals 5 năm
  (age 26 có wedding_fund, KHÔNG education_university/retirement_fund); biên
  22/70/throw; dependents 0/3; idempotent.
- **AC3** không khuyến nghị sản phẩm — FINANCIAL_TARGET_TYPES + deny-list test
  (data + engine output 9 độ tuổi).
- **AC4** ≥6 test — +7 test trong `test/life-stage.test.ts` (7 it: 2 data + 5
  engine/biên/AC3/idempotent).
- **AC5** gate XANH + <800 dòng + scope packages/backtest — chỉ 3 file backtest,
  KHÔNG đụng apps/api / apps/web / migration.

## Gate (loại A — module backtest; chạy trong worktree b3n39 từ develop 49f61b4)

| Lệnh | Kết quả |
| --- | --- |
| `npm run build -w @smart-invest/shared` | tsc -b OK (dist) |
| `npm test -w @smart-invest/backtest` | **101/101 XANH** (11 file; 94 cũ + 7 mới) |
| `npx tsc -b` (root worktree) | XANH, exit 0 |
| `npx eslint` 3 file | XANH, 0 problems |
| `npm run build -w @smart-invest/backtest` | tsc -b OK |
| `wc -l` | 230 + 123 (+88 index) < 800 dòng |
| scope | đúng packages/backtest |

Lưu ý kỹ thuật: test đặt trong `packages/backtest/test/` (vitest config include
`test/**/*.test.ts` — đúng quy ước workspace).
