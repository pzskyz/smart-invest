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
| Quỹ cổ phiếu / ETF | 21,8% | −42,5% | 2022 (-34,5%) | 14,8% | 2020-01-02 → 2025-12-31 | có |
| Cổ phiếu riêng lẻ | 21,8% | −42,5% | 2022 (-34,5%) | 14,8% | 2020-01-02 → 2025-12-31 | có |
| Vàng | 17,5% | −19,4% | 2021 (-4,9%) | 21,6% | 2020-01-02 → 2025-12-31 | có |
| Tiền mã hoá | 51,0% | −74,7% | 2022 (-63,0%) | 55,6% | 2020-01-02 → 2025-12-31 | có |


- Quỹ trái phiếu: **chưa đo** (không có chuỗi) → mọi đặc tính null + giả định có nhãn, nhãn tối đa "Cân nhắc".
- Quỹ cổ phiếu/ETF (sửa theo review): đo trên chỉ số VN30 đủ 2020–2025 (bỏ proxy ngắn từ 2023-07 vốn thiếu 2022), measured=true, measureSource "Chỉ số VN30 (quỹ bám chỉ số) — chưa trừ phí quản lý và sai lệch bám chỉ số". Cổ phiếu riêng lẻ cùng chuỗi nhưng là CẬN DƯỚI (lý do nói rõ). Thứ tự rủi ro maxDD (test): tiền gửi 0 < vàng 19,4% < quỹ cổ phiếu 42,5% ≤ cổ phiếu riêng lẻ 42,5% < crypto 74,7%; vol 0 < 17,5% < 51%.
- Tiền gửi: lãi = trung bình kỳ hạn 12 tháng của bảng tham chiếu (2026-11-14), không in tên ngân hàng.

## Luật khớp (sau review: HAI kiểm, nhãn cuối = XẤU HƠN)
1. `maxDrawdown` so với `DRAWDOWN_LIMITS[band]` (luôn): ≤ ngưỡng khớp · ≤ 1,5× cân nhắc · > lệch.
2. `volAnn` so với số % người dùng chọn ở câu bien_do_nam (nếu có; "trên 30%" → bỏ kiểm), cùng quy tắc.
3. reasons ghi CẢ HAI kiểm với số. `FitProfile.drawdownTolerance` đổi thành `volTolerance`; kết quả có `drawdownLimit` + `volLimit`.
Test "ưu tiên số người dùng thay band" kiểu cũ đã xoá.

## Nhãn mẫu trên dữ liệu thật (GRI = Nguy cơ cao; GRI không đổi nhãn)
### Hồ sơ Bảo thủ (ngưỡng sụt giảm 5%, biến động chọn 10%), GRI = Nguy cơ cao

- **Tiền gửi có kỳ hạn** → Khớp hồ sơ của bạn
  - Sụt giảm sâu nhất theo bảng lãi suất tham chiếu: 0% ≤ ngưỡng 5% của bậc Bảo thủ.
  - Biến động năm 0,0% ≤ mức 10% bạn chọn.
- **Quỹ trái phiếu** → Cân nhắc
  - Chưa đo được: bộ dữ liệu chưa có chuỗi cho loại này; đặc tính là giả định có nhãn, do đó nhãn tối đa là Cân nhắc.
- **Quỹ cổ phiếu / ETF** → Lệch hồ sơ của bạn
  - Sụt giảm sâu nhất 2020–2025: −42,5% > 1,5× ngưỡng (7,5%; ngưỡng 5% của bậc Bảo thủ).
  - Biến động năm 21,8% > 1,5× mức 10% bạn chọn (15,0%).
- **Cổ phiếu riêng lẻ** → Lệch hồ sơ của bạn
  - Sụt giảm sâu nhất 2020–2025: −42,5% > 1,5× ngưỡng (7,5%; ngưỡng 5% của bậc Bảo thủ).
  - Biến động năm 21,8% > 1,5× mức 10% bạn chọn (15,0%).
  - Số đo dùng chỉ số rổ cổ phiếu vốn hoá lớn làm cận dưới; rủi ro riêng lẻ thường cao hơn chỉ số.
- **Vàng** → Lệch hồ sơ của bạn
  - Sụt giảm sâu nhất 2020–2025: −19,4% > 1,5× ngưỡng (7,5%; ngưỡng 5% của bậc Bảo thủ).
  - Biến động năm 17,5% > 1,5× mức 10% bạn chọn (15,0%).
- **Tiền mã hoá** → Lệch hồ sơ của bạn
  - Sụt giảm sâu nhất 2020–2025: −74,7% > 1,5× ngưỡng (7,5%; ngưỡng 5% của bậc Bảo thủ).
  - Biến động năm 51,0% > 1,5× mức 10% bạn chọn (15,0%).

### Hồ sơ Cân bằng (ngưỡng sụt giảm 20%, biến động chọn 20%), GRI = Nguy cơ cao

- **Tiền gửi có kỳ hạn** → Khớp hồ sơ của bạn
  - Sụt giảm sâu nhất theo bảng lãi suất tham chiếu: 0% ≤ ngưỡng 20% của bậc Cân bằng.
  - Biến động năm 0,0% ≤ mức 20% bạn chọn.
- **Quỹ trái phiếu** → Cân nhắc
  - Chưa đo được: bộ dữ liệu chưa có chuỗi cho loại này; đặc tính là giả định có nhãn, do đó nhãn tối đa là Cân nhắc.
- **Quỹ cổ phiếu / ETF** → Lệch hồ sơ của bạn
  - Sụt giảm sâu nhất 2020–2025: −42,5% > 1,5× ngưỡng (30,0%; ngưỡng 20% của bậc Cân bằng).
  - Biến động năm 21,8% vượt mức 20% bạn chọn nhưng trong 1,5× (30,0%).
- **Cổ phiếu riêng lẻ** → Lệch hồ sơ của bạn
  - Sụt giảm sâu nhất 2020–2025: −42,5% > 1,5× ngưỡng (30,0%; ngưỡng 20% của bậc Cân bằng).
  - Biến động năm 21,8% vượt mức 20% bạn chọn nhưng trong 1,5× (30,0%).
  - Số đo dùng chỉ số rổ cổ phiếu vốn hoá lớn làm cận dưới; rủi ro riêng lẻ thường cao hơn chỉ số.
- **Vàng** → Khớp hồ sơ của bạn
  - Sụt giảm sâu nhất 2020–2025: −19,4% ≤ ngưỡng 20% của bậc Cân bằng.
  - Biến động năm 17,5% ≤ mức 20% bạn chọn.
- **Tiền mã hoá** → Lệch hồ sơ của bạn
  - Sụt giảm sâu nhất 2020–2025: −74,7% > 1,5× ngưỡng (30,0%; ngưỡng 20% của bậc Cân bằng).
  - Biến động năm 51,0% > 1,5× mức 20% bạn chọn (30,0%).

### Hồ sơ Chủ động (ngưỡng sụt giảm 50%, biến động chọn không có số), GRI = Nguy cơ cao

- **Tiền gửi có kỳ hạn** → Khớp hồ sơ của bạn
  - Sụt giảm sâu nhất theo bảng lãi suất tham chiếu: 0% ≤ ngưỡng 50% của bậc Chủ động.
- **Quỹ trái phiếu** → Cân nhắc
  - Chưa đo được: bộ dữ liệu chưa có chuỗi cho loại này; đặc tính là giả định có nhãn, do đó nhãn tối đa là Cân nhắc.
- **Quỹ cổ phiếu / ETF** → Khớp hồ sơ của bạn
  - Sụt giảm sâu nhất 2020–2025: −42,5% ≤ ngưỡng 50% của bậc Chủ động.
- **Cổ phiếu riêng lẻ** → Khớp hồ sơ của bạn
  - Sụt giảm sâu nhất 2020–2025: −42,5% ≤ ngưỡng 50% của bậc Chủ động.
  - Số đo dùng chỉ số rổ cổ phiếu vốn hoá lớn làm cận dưới; rủi ro riêng lẻ thường cao hơn chỉ số.
- **Vàng** → Khớp hồ sơ của bạn
  - Sụt giảm sâu nhất 2020–2025: −19,4% ≤ ngưỡng 50% của bậc Chủ động.
- **Tiền mã hoá** → Cân nhắc
  - Sụt giảm sâu nhất 2020–2025: −74,7% vượt ngưỡng 50% của bậc Chủ động nhưng trong 1,5× ngưỡng (75,0%).

## Còn lại cần lưu ý
- Bảng phí/thanh khoản tĩnh là tổng hợp thủ công, chưa có nguồn pháp lý trích dẫn; K1b UI phải gắn "tổng hợp tham khảo, ngày 2026-12-03" ở mỗi dòng (theo review).
- Deny-list: không dùng "nên" làm liên từ (đã viết lại); "VN30" xuất hiện hợp lệ ở measureSource theo yêu cầu review nên bỏ khỏi danh sách cấm của test (các mã/sản phẩm/ngân hàng khác vẫn cấm).

## Test (`channel-fit.test.ts` 33 + barrel 1)
Biên 3 nhãn × 5 band (sụt giảm) + biên kiểm biến động (≤, +0,001, =1,5×, +0,001) (≤, +0,001, =1,5×, 1,5×+0,001) · ưu tiên số người dùng (cả hai chiều) · `fitProfileFromJ1` · measured=false (5 band; vẫn bị hạ bởi thanh khoản) · ràng buộc loại (crypto, cổ phiếu đơn lẻ) · thời hạn <1 năm (−20% hạ; −10% không hạ; không dưới lệch) · thanh khoản (khóa kỳ hạn) + cộng dồn · GRI: nhãn+reasons y hệt, chỉ vol>15%, Khủng hoảng cũng có, An toàn/Cảnh giác/tắt cờ không, vol đúng 15% không · thứ tự cố định mọi band · kỳ đo ngắn · đo trên dữ liệu thật (hữu hạn, thứ tự rủi ro, thiếu chuỗi → measured=false không ném lỗi) · deny-list toàn output (5 band × 3 bộ ràng buộc × 2 hồ sơ thời hạn, + CHANNELS + disclaimer; tên ngân hàng lấy động từ SAVINGS_RATES + danh sách mã/sản phẩm) · hai band khác nhau cho nhãn khác nhau · btc_usd.csv tươi.
**Mutation** (bản sau review): bỏ kiểm vol ⇒ 3 FAIL; chọn nhãn TỐT hơn thay vì xấu hơn ⇒ 3 FAIL; so sụt giảm với số vol người dùng ⇒ 1 FAIL; khớp vol `≤`→`<` ⇒ 1 FAIL (đã khôi phục). Vòng trước: ≤→< 5 FAIL, bỏ trần measured=false 2, GRI đổi nhãn 1, bỏ loại ràng buộc 2.

## Gate toàn repo
typecheck / lint / build 0 · backtest 222 (184+38) · shared 8 · api 163 · web 116 = **509/509** · không còn DB si_test* · research/data không đổi ngoài btc_usd.csv (commit riêng).
