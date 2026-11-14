# B3-N37 — H2 so lãi suất sổ tiết kiệm — CHO-REVIEW (baby3)

- Nhánh: `fix/baby3-b3n37` — head `29ce09f` (rẽ từ develop `2c915c4`, 1 commit 8 file 565+/0-).
- Chạy gate ngày 2026-11-14, đúng commit trên nhánh WP.

## AC đối chiếu

| AC | Bằng chứng | Kết quả |
|----|-----------|---------|
| AC1 bảng ≥6 NH × ≥3 kỳ hạn + updatedAt | `SAVINGS_RATES` 6 NH (VCB/BIDV/ACB/TCB/VPBank/TPBank) × 3/6/12 tháng; `SAVINGS_RATES_UPDATED_AT` "2026-11-14" + source + disclaimer; test backtest "AC1: ≥6 ngân hàng..." + api "AC1: bảng ≥6..." | ĐẠT |
| AC2 API scope userId + disclaimer | GET /api/savings-compare?userId= — 400 uuid sai / 401 không token; holdings chỉ items class `cash` của đúng user (test scope: sổ 999M user khác KHÔNG lọt; securities 10M bị lọc); disclaimer "Lãi suất tham khảo có thể lỗi thời — đối chiếu trang ngân hàng chính thức." | ĐẠT |
| AC3 UI minh bạch | Dashboard section data-testid=savings-compare: bảng bank×kỳ hạn highlight best, holdings + estInterest12m, disclaimer + "KHÔNG phải khuyến nghị chuyển ngân hàng"; test khẳng định không có chữ "nên chuyển/hãy chuyển" | ĐẠT |
| AC4 ≥6 test | +8: backtest 3 (bảng/best max/minh bạch) + api 4 (400+401/scope+est/bảng+disclaimer/user riêng) + web 1 (render + endpoint userId + không khuyến nghị) | ĐẠT |
| AC5 gate XANH + <800 dòng + scope 3 nơi | backtest vitest 94/94 (91+3), api vitest 88/88 (84+4), web vitest 59/59 (58+1); `tsc -b` toàn repo exit 0; eslint các file đổi exit 0; `npm run build -w apps/web` OK (400.13 kB); file lớn nhất 198 dòng (api test), savings-rates 80 + route 77 + Dashboard +107 — tất cả <800; scope đúng packages/backtest + apps/api + apps/web | ĐẠT |

## Ghi chú thiết kế

- **Class `cash`, không phải `savings`**: seed DB 0000 chỉ có `cash` = "Tiền mặt / Tiết kiệm" — không có class `savings` riêng. API đọc items class `cash` (nơi số dư sổ thật sự nằm); ghi rõ để BA quyết có tách class sau hay không (nằm ngoài scope WP này).
- **estInterest12m thô**: amount × best rate / 100 — không lãi kép, không tính rút trước; nhãn "~lãi 1 năm" minh bạch là ước tính.
- **Lưu ý môi trường worktree**: worktree không có node_modules riêng — resolution rơi vào node_modules repo chính (dist backtest cũ, chưa có export mới) → tạo symlink cục bộ `node_modules/@smart-invest/backtest → ../../packages/backtest` (ngoài git, .claude/ gitignored) để tsc/vitest của apps/api thấy export mới. Trên develop sau gộp không cần thao tác này (dist gộp đã chứa export).
- Số lãi suất là THAM KHẢO tại 2026-11-14 — MANUAL upkeep: BA rà lại trang ngân hàng, ghi đè SAVINGS_RATES + đẩy updatedAt. KHÔNG scrape tự động, KHÔNG data trả phí (đúng nguồn cảnh báo spec).
