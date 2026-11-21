# B3-N49 — Bộ J J2 template đã backtest — CHO-REVIEW (baby3)

- Nhánh: `fix/baby3-b3n49` — head commit code (rẽ từ develop `a83796b`, 1 commit 3 file; engine 381 + test 184 dòng).
- Chạy gate ngày 2026-11-21, đúng commit trên nhánh WP.

## AC đối chiếu

| AC | Bằng chứng | Kết quả |
|----|-----------|---------|
| AC1 5 template dải % hợp lệ + khớp 5 bậc J1 | ALLOCATION_TEMPLATES bandId === INVESTOR_PROFILE_BANDS ids (test); sum(min) ≤ 100 ≤ sum(max) mọi template; min ≤ max mỗi lớp; labels chỉ LOẠI tài sản | ĐẠT |
| AC2 backtest thật metrics hữu hạn | dataset thật research/data (VNINDEX/GSPC/GC=F×USDVND/BTC + tiền gửi synthetic 6%) qua runBacktest; test: cagr/vol/maxDD/sharpe Number.isFinite, maxDD ∈ [0,1], weights sum 100±0.01, perClass 5 lớp hữu hạn; thứ tự rủi ro: CAGR Chủ động > Bảo thủ + maxDD Chủ động ≥ Bảo thủ; deterministic deep-equal | ĐẠT |
| AC3 constraints loại lớp | 'không crypto' → excludedClasses ['crypto'], crypto weight 0/undefined, sum còn lại 100 (test); 'không cổ phiếu đơn lẻ' → KHÔNG loại lớp + constraintNote 'template dùng chỉ số tổng proxy' (test); classesExcludedByConstraints pure | ĐẠT |
| AC4 giả định/giới hạn/nhãn | result.assumptions === J2_GIA_DINH (tiền gửi 6%/năm giả định + CHƯA tính chênh SJC + chưa phí/thuế + proxy); limitations === J2_GIOI_HAN; pastLabel 'Kết quả quá khứ — không cam kết kết quả tương lai.'; disclaimer; period {2020-01-02 → 2025-12-31} (ngày đầu mọi series có giá — test) | ĐẠT |
| AC5 ≥8 test + deny-list + gate + scope | +9 test; backtest vitest 140/140 (131+9); deny-list: JSON output không vcb/fpt/ssi/vndirect/fireant/quỹ mở/bảo hiểm nhân thọ/fmarket/vinamilk + labels chỉ 5 loại; tsc -b XANH, eslint XANH; engine 381 + test 184 <800; scope packages/backtest thuần | ĐẠT |

## Ghi chú thiết kế

- **Tiền gửi = series synthetic** theo ngày phiên VN với lãi cố định giả định 6%/năm (TIEN_GUI_LAI_CO_DINH export) — KHÔNG là lãi suất ngân hàng thật (test: vol≈0, maxDD≈0, cagr≈6%).
- **Vàng quy VND**: GC=F × tỷ giá USD/VND ffill ≤ngày; test sanity goldVndReturn ≥ goldUsdReturn (tỷ giá tăng trong giai đoạn).
- **RecoveryDays**: số điểm equity từ đáy maxDD tới vượt lại đỉnh cũ; null nếu chưa hồi phục trong cửa sổ (test chấp nhận cả 2, không NaN).
- **J1 rang_buoc neutral**: "không cổ phiếu đơn lẻ" không loại lớp — proxy chỉ số tổng không phải cổ phiếu đơn lẻ (note trong result).
