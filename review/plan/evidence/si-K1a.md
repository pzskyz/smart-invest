# si-K1a — engine "Kênh nào hợp với TÔI" (2026-12-03)

Nhánh feat/k1a-channel-fit từ develop d36bd1b · chưa push · si-worker@smart-invest. Đặc tả: docs/spec-K1-2026-12-03.md.

## Bước 0 — làm tươi BTC (2 commit riêng, đã có từ trước khi bắt đầu engine)
- 16e8649: `YAHOO_REFRESH_TARGETS` thêm `{quote:"BTC-USD", file:"btc_usd.csv", ticker:"BTC"}` (13 target; end date động như 12 target kia). KHÔNG ghi `crypto_btc.csv`. Test `yahoo-refresh.test.ts` đổi 12→13, khẳng định BTC→btc_usd.csv, không target nào trỏ crypto_btc.csv, không file đích nào bị 2 target ghi.
- f4cc85b: **smoke thật** `npx tsx scripts/fetch-yahoo-extra.ts`: `btc_usd.csv: 2529 dòng (2020-01-01 → 2026-12-03)` (trước 2.494 dòng, dừng 2026-10-29); 0 ngày trùng. Các file Yahoo khác cùng chạy (cùng ngày cuối → cảnh báo "không tiến" là đúng vì cron đã chạy sáng nay); đã `git checkout` các file cron khác — chỉ commit btc_usd.csv.

## Engine `packages/backtest/src/channel-fit.ts`
- `CHANNELS` (6 loại, thứ tự cố định: tiền gửi · quỹ trái phiếu · quỹ cổ phiếu/ETF · cổ phiếu riêng lẻ · vàng · tiền mã hoá) + bảng tĩnh thanh khoản/phí (`staticSource` + `CHANNELS_STATIC_UPDATED_AT=2026-12-03`).
- `measureChannels(priceData)`: chạy `runBacktest` 100% đơn lớp (giống perClass của J2) trên `J2_BACKTEST_PERIOD`, cắt theo dữ liệu có; vàng/crypto quy VND qua `seriesInVnd` (export từ allocation-templates, dùng lại logic goldInVnd). `K1_PRICE_FILES` = danh sách file tường minh (không đụng crypto_btc.csv — bài học collision).
- `DRAWDOWN_LIMITS` (5/10/20/35/50%), `fitChannels({profile, channels, griBand, griTiltEnabled})` → khop / can_nhac / lech / loai_theo_rang_buoc + `reasons[]` có số; `context[]` riêng cho GRI. `fitProfileFromJ1(scoreProfile(...))` trích hồ sơ từ J1.
- Export barrel (`index.ts`) + test barrel chạy thật (B3-N43b).

## Số đo thật (research/data, ngày 03/12/2026)
| Loại kênh | Biến động năm | Sụt giảm sâu nhất | Năm lịch tệ nhất | CAGR (quá khứ) | Kỳ đo | Đo? |
|---|---|---|---|---|---|---|
| Tiền gửi có kỳ hạn | 0,0% | 0% | 2026 (0,0%) | 5,4% | bảng tham chiếu 2026-11-14 | có |
| Quỹ trái phiếu | — | — | — | — | — | chưa — giả định |
| Quỹ cổ phiếu / ETF | 20,3% | −16,1% | 2024 (19,5%) | 26,5% | 2023-07-17 → 2025-12-31 | có |
| Cổ phiếu riêng lẻ | 21,8% | −42,5% | 2022 (-34,5%) | 14,8% | 2020-01-02 → 2025-12-31 | có |
| Vàng | 17,5% | −19,4% | 2021 (-4,9%) | 21,6% | 2020-01-02 → 2025-12-31 | có |
| Tiền mã hoá | 51,0% | −74,7% | 2022 (-63,0%) | 55,6% | 2020-01-02 → 2025-12-31 | có |


- Quỹ trái phiếu: **chưa đo** (không có chuỗi) → mọi đặc tính null + giả định có nhãn, nhãn tối đa "Cân nhắc".
- Quỹ cổ phiếu/ETF: proxy chỉ có từ 2023-07-17 → kỳ đo ngắn hơn; lý do trong output ghi rõ "ngắn hơn kỳ chuẩn". Hệ quả: sụt giảm −16% **thấp hơn** vàng (−19%) và chỉ số (−42%) — vì kỳ ngắn không gồm 2022. Test thứ tự rủi ro dùng kênh "cổ phiếu riêng lẻ" (chỉ số, đủ 2020–2025): tiền gửi 0 < vàng 19,4% < cổ phiếu 42,5% < crypto 74,7%; vol 0 < 17,5% < 51%.
- Tiền gửi: lãi = trung bình kỳ hạn 12 tháng của bảng tham chiếu (cập nhật 2026-11-14), không in tên ngân hàng; vol/sụt giảm = 0.

## Nhãn mẫu trên dữ liệu thật (GRI = Nguy cơ cao, không đổi nhãn)
### Hồ sơ Bảo thủ (ngưỡng 5%), GRI = Nguy cơ cao

- **Tiền gửi có kỳ hạn** → Khớp hồ sơ của bạn
  - Sụt giảm sâu nhất theo bảng lãi suất tham chiếu: 0% ≤ ngưỡng 5% (theo bậc Bảo thủ).
- **Quỹ trái phiếu** → Cân nhắc
  - Chưa đo được: bộ dữ liệu chưa có chuỗi cho loại này; đặc tính là giả định có nhãn, do đó nhãn tối đa là Cân nhắc.
- **Quỹ cổ phiếu / ETF** → Lệch hồ sơ của bạn
  - Sụt giảm sâu nhất 2023–2025: −16,1% > 1,5× ngưỡng (7,5%; ngưỡng 5% theo bậc Bảo thủ).
  - Kỳ đo của loại này (2023–2025) ngắn hơn kỳ chuẩn (2020–2025): số sụt giảm có thể chưa phản ánh giai đoạn xấu hơn.
  - (ngữ cảnh) GRI hiện ở Nguy cơ cao: biến động ngắn hạn thường lớn hơn bình thường (loại này có biến động năm 20%); chỉ là ngữ cảnh, không đổi nhãn.
- **Cổ phiếu riêng lẻ** → Lệch hồ sơ của bạn
  - Sụt giảm sâu nhất 2020–2025: −42,5% > 1,5× ngưỡng (7,5%; ngưỡng 5% theo bậc Bảo thủ).
  - Số đo dùng chỉ số rổ cổ phiếu vốn hoá lớn làm cận dưới; rủi ro riêng lẻ thường cao hơn chỉ số.
  - (ngữ cảnh) GRI hiện ở Nguy cơ cao: biến động ngắn hạn thường lớn hơn bình thường (loại này có biến động năm 22%); chỉ là ngữ cảnh, không đổi nhãn.
- **Vàng** → Lệch hồ sơ của bạn
  - Sụt giảm sâu nhất 2020–2025: −19,4% > 1,5× ngưỡng (7,5%; ngưỡng 5% theo bậc Bảo thủ).
  - (ngữ cảnh) GRI hiện ở Nguy cơ cao: biến động ngắn hạn thường lớn hơn bình thường (loại này có biến động năm 18%); chỉ là ngữ cảnh, không đổi nhãn.
- **Tiền mã hoá** → Lệch hồ sơ của bạn
  - Sụt giảm sâu nhất 2020–2025: −74,7% > 1,5× ngưỡng (7,5%; ngưỡng 5% theo bậc Bảo thủ).
  - (ngữ cảnh) GRI hiện ở Nguy cơ cao: biến động ngắn hạn thường lớn hơn bình thường (loại này có biến động năm 51%); chỉ là ngữ cảnh, không đổi nhãn.

### Hồ sơ Chủ động (ngưỡng 50%), GRI = Nguy cơ cao

- **Tiền gửi có kỳ hạn** → Khớp hồ sơ của bạn
  - Sụt giảm sâu nhất theo bảng lãi suất tham chiếu: 0% ≤ ngưỡng 50% (theo bậc Chủ động).
- **Quỹ trái phiếu** → Cân nhắc
  - Chưa đo được: bộ dữ liệu chưa có chuỗi cho loại này; đặc tính là giả định có nhãn, do đó nhãn tối đa là Cân nhắc.
- **Quỹ cổ phiếu / ETF** → Khớp hồ sơ của bạn
  - Sụt giảm sâu nhất 2023–2025: −16,1% ≤ ngưỡng 50% (theo bậc Chủ động).
  - Kỳ đo của loại này (2023–2025) ngắn hơn kỳ chuẩn (2020–2025): số sụt giảm có thể chưa phản ánh giai đoạn xấu hơn.
  - (ngữ cảnh) GRI hiện ở Nguy cơ cao: biến động ngắn hạn thường lớn hơn bình thường (loại này có biến động năm 20%); chỉ là ngữ cảnh, không đổi nhãn.
- **Cổ phiếu riêng lẻ** → Khớp hồ sơ của bạn
  - Sụt giảm sâu nhất 2020–2025: −42,5% ≤ ngưỡng 50% (theo bậc Chủ động).
  - Số đo dùng chỉ số rổ cổ phiếu vốn hoá lớn làm cận dưới; rủi ro riêng lẻ thường cao hơn chỉ số.
  - (ngữ cảnh) GRI hiện ở Nguy cơ cao: biến động ngắn hạn thường lớn hơn bình thường (loại này có biến động năm 22%); chỉ là ngữ cảnh, không đổi nhãn.
- **Vàng** → Khớp hồ sơ của bạn
  - Sụt giảm sâu nhất 2020–2025: −19,4% ≤ ngưỡng 50% (theo bậc Chủ động).
  - (ngữ cảnh) GRI hiện ở Nguy cơ cao: biến động ngắn hạn thường lớn hơn bình thường (loại này có biến động năm 18%); chỉ là ngữ cảnh, không đổi nhãn.
- **Tiền mã hoá** → Cân nhắc
  - Sụt giảm sâu nhất 2020–2025: −74,7% vượt ngưỡng 50% (theo bậc Chủ động) nhưng trong 1,5× ngưỡng (75,0%).
  - (ngữ cảnh) GRI hiện ở Nguy cơ cao: biến động ngắn hạn thường lớn hơn bình thường (loại này có biến động năm 51%); chỉ là ngữ cảnh, không đổi nhãn.

## Quyết định cần leader biết
1. **Câu "Mức sụt chịu được" của J1 là câu HÀNH VI (`sut_gia_vnd`: rút hết/giữ/mua thêm khi 100tr→80tr), không có số %.** Câu có số là `bien_do_nam` ("biến động giá trị danh mục chấp nhận tối đa trong 1 năm": 5/10/20/30/trên 30%). Mình map câu này làm "số người dùng chọn" (ưu tiên hơn band); "trên 30%" không có số → dùng ngưỡng band. Hai khái niệm (biến động năm vs sụt giảm sâu nhất) không đồng nhất — nếu muốn thêm câu hỏi riêng về sụt giảm tối đa thì đó là thay đổi J1 (ngoài phạm vi K1a). `fitProfileFromJ1` có test khóa danh sách option của câu này (đổi câu hỏi → test đỏ).
2. GRI ngữ cảnh nằm ở `context[]` riêng (không lẫn `reasons[]`) — K1b chỉ cần hiển thị.
3. Bảng tĩnh phí/thanh khoản là tổng hợp thủ công, KHÔNG có nguồn pháp lý trích dẫn cụ thể (tránh bịa số điều khoản) — ghi rõ "cần rà lại định kỳ"; cần BA xác nhận các dải trước khi lên UI.
4. Deny-list quét toàn output bắt được từ "nên" dùng làm liên từ trong 2 ghi chú; đã viết lại ("vì vậy"/"do đó") — nên giữ quy ước này khi K1b thêm chữ trên UI.

## Test (`channel-fit.test.ts` 33 + barrel 1)
Biên 3 nhãn × 5 band (≤, +0,001, =1,5×, 1,5×+0,001) · ưu tiên số người dùng (cả hai chiều) · `fitProfileFromJ1` · measured=false (5 band; vẫn bị hạ bởi thanh khoản) · ràng buộc loại (crypto, cổ phiếu đơn lẻ) · thời hạn <1 năm (−20% hạ; −10% không hạ; không dưới lệch) · thanh khoản (khóa kỳ hạn) + cộng dồn · GRI: nhãn+reasons y hệt, chỉ vol>15%, Khủng hoảng cũng có, An toàn/Cảnh giác/tắt cờ không, vol đúng 15% không · thứ tự cố định mọi band · kỳ đo ngắn · đo trên dữ liệu thật (hữu hạn, thứ tự rủi ro, thiếu chuỗi → measured=false không ném lỗi) · deny-list toàn output (5 band × 3 bộ ràng buộc × 2 hồ sơ thời hạn, + CHANNELS + disclaimer; tên ngân hàng lấy động từ SAVINGS_RATES + danh sách mã/sản phẩm) · hai band khác nhau cho nhãn khác nhau · btc_usd.csv tươi.
**Mutation**: khớp `≤`→`<` ⇒ 5 FAIL; bỏ trần measured=false ⇒ 2 FAIL; GRI đổi nhãn ⇒ 1 FAIL; bỏ loại ràng buộc ⇒ 2 FAIL (đã khôi phục, xanh).

## Gate toàn repo
typecheck / lint / build 0 · backtest 218 (184+34) · shared 8 · api 163 · web 116 = **505/505** · không còn DB si_test* · research/data không đổi ngoài btc_usd.csv (commit riêng).
