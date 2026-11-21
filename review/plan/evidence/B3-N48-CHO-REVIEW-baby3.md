# B3-N48 — Bộ J J1 bảng hỏi → hồ sơ 5 bậc — CHO-REVIEW (baby3)

- Nhánh: `fix/baby3-b3n48` — head commit code (rẽ từ develop `e93e87e`, 1 commit 3 file; engine 290 + test 229 dòng).
- Chạy gate ngày 2026-11-20, đúng commit trên nhánh WP.

## AC đối chiếu

| AC | Bằng chứng | Kết quả |
|----|-----------|---------|
| AC1 pure + per-question minh bạch | scoreProfile(answers) không DB/I/O; test deep-equal 2 lần gọi; perQuestion 10 dòng {questionId, optionId, optionLabel, score} khớp option table; totalScore = tổng (12 nền) | ĐẠT |
| AC2 biên 5 bậc | INVESTOR_PROFILE_BANDS [12,18]/[19,26]/[27,34]/[35,42]/[43,48] hằng export; test biên 18→Bảo thủ, 19→Thận trọng, 26/27, 34/35, 42/43, 48→Chủ động + hai đầu 12/48; helper atTotal xây tổng chính xác | ĐẠT |
| AC3 override | chosen khác scored → override {chosen, scoredBand} + reason 'Bạn tự chọn bậc...ghi nhận lệch'; chọn đúng bậc → override có nhưng KHÔNG thêm reason lệch (test 2 nhánh) | ĐẠT |
| AC4 ràng buộc | rang_buoc optionConstraints: khong_crypto → ['không crypto'], khong_co_phieu_don_le → ['không cổ phiếu đơn lẻ'], khong_han_che → [] — test 3 nhánh (constraints chỉ chứa nhánh đã chọn) | ĐẠT |
| AC5 ≥8 test + deny-list + gate + scope | +10 test; backtest vitest 131/131 (121+10); deny-list: JSON output không chứa vcb/fpt/ssi/vndirect/fireant/quỹ mở/etf/bảo hiểm nhân thọ/fmarket + disclaimer đúng hằng; tsc -b XANH, eslint XANH; engine 290 + test 229 <800; scope packages/backtest thuần | ĐẠT |

## Ghi chú thiết kế

- **Câu ràng buộc giữ điểm neutral 3 mọi lựa chọn** — sở thích KHÔNG phải rủi ro; tổng điểm thực 12–48 (9 câu rủi ro × 1–5 + 3). Biên bậc đặt theo khoảng thật, ghi rõ comment.
- Mức sụt chịu được hỏi bằng VND trên số dư thật: 'Bạn đầu tư 100 triệu; sau 3 tháng danh mục còn 80 triệu (giảm 20 triệu). Bạn làm gì?' — 5 lựa chọn hành vi (rut_het → them_tien).
- UI/API là J5 (chờ sếp + Q03(14)) — engine chỉ export data + hàm, KHÔNG hiển thị user.
