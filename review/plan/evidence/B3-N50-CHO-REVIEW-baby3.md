# B3-N50 — Bộ J J3 quy tắc nghiêng GRI — CHO-REVIEW (baby3)

- Nhánh: `fix/baby3-b3n50` — head commit code (rẽ từ develop `ee77fd1`, 1 commit 4 file; gri-tilt 235 + test 172 + allocation-templates +29).
- Chạy gate ngày 2026-11-21, đúng commit trên nhánh WP.

## AC đối chiếu

| AC | Bằng chứng | Kết quả |
|----|-----------|---------|
| AC1 quy tắc theo band | GRI_TILT_RULES: nguy_co_cao (VN −6/Mỹ −4/TG +6/vàng +4) + khung_hoang (VN −10/Mỹ −10/TG +12/vàng +8); an_toan/canh_giac KHÔNG có quy tắc (test []); deltas đối xứng sum 0; khủng hoảng tổng cổ phiếu −20 > nguy cơ cao −10 (test 'phòng thủ mạnh hơn'); applyGriTilt delta đúng lớp + clamp ≥0 + chuẩn hoá 100 (test clamp cổ phiếu 4−10→0) | ĐẠT |
| AC2 stale không nghiêng | runGriTilt stale=true → applied=false + reason 'GRI dữ liệu cũ (stale) — không đủ tin cậy để nghiêng' + adjustedWeights === originalWeights + backtestWith === backtestWithout (test) | ĐẠT |
| AC3 lý do mỗi quy tắc | 4 reasons cho nguy_co_cao, mỗi chuỗi chứa band + lớp + số điểm cụ thể (test reasons.toHaveLength(4) + contains 'Nguy cơ cao'); band không quy tắc → reason 'không quy tắc nghiêng, giữ template gốc' | ĐẠT |
| AC4 backtest có/không | dataset thật 2020-2025 qua prepareJ2Data/runJ2Weights (tái dùng J2); backtestWithout (template gốc) vs backtestWith (adjusted) — metrics hữu hạn (test); khủng hoảng: tổng cổ phiếu giảm đúng 20 điểm % + tiền gửi/vàng tăng (test); constraints J1 truyền tiếp 'không crypto' (test) | ĐẠT |
| AC5 công tắc + ≥8 test + deny-list + gate + scope | enabled=false → applied=false + reason 'CÔNG TẮT...TẮT' (test); +10 test; backtest vitest 150/150 (140+10); deny-list: JSON không vcb/fpt/quỹ mở/etf/bảo hiểm nhân thọ/fmarket/vinamilk; tsc -b XANH, eslint XANH; gri-tilt 235 + test 172 <800; scope packages/backtest thuần | ĐẠT |

## Ghi chú thiết kế

- **Deltas cụ thể**: Nguy cơ cao tổng cổ phiếu −10 (VN −6/Mỹ −4) + TG +6 + vàng +4; Khủng hoảng tổng −20 (VN −10/Mỹ −10) + TG +12 + vàng +8 — số cụ thể ghi trong spec yêu cầu "ghi số cụ thể từng quy tắc", hiện trong GRI_TILT_RULES + reason từng dòng.
- **Stale guard** đúng mệnh đề: chỉ áp khi GRI KHÔNG stale — stale → template gốc + reason (L2 fields B3-N43).
- **allocation-templates refactor**: tách prepareJ2Data + runJ2Weights export (J3 tái dùng; runTemplateBacktests hành vi giữ nguyên — backtest suite 150/150 chứng minh không regress).
- KHÔNG khuyến nghị giao dịch cụ thể — chỉ dải % theo LOẠI; deny-list test.
