# si-K1b — GET /api/channel-fit + trang #/channels (2026-12-03)

Nhánh feat/k1b-channels từ develop 7910d5f · chưa push · si-worker@smart-invest. Đặc tả: docs/spec-K1-2026-12-03.md mục 5.

## API `GET /api/channel-fit` (apps/api/src/routes/investor-profile.ts, cùng đường với my-allocation)
- Auth + scope theo token (không nhận userId từ query — test). Chưa có hồ sơ → **404 + hướng dẫn #/profile**.
- Hồ sơ J5a: `fitProfileFromJ1(scoreProfile(answers, bậc đã lưu))` + `constraints` đã lưu; `measureChannels` cache theo nguồn dữ liệu (WeakMap theo Map giá; Map giá cache theo dataDir). Dữ liệu = `K1_PRICE_FILES` tường minh từ `deps.dataDir` (hoặc dep `channelData`) — KHÔNG quét cả thư mục (crypto_btc.csv trùng ticker).
- GRI: `readGriSnapshot` + `griBand`; **thiếu / stale / hồ sơ tắt cờ → không thêm ngữ cảnh GRI** và response ghi `gri.note` (lý do). Có ngữ cảnh chỉ ở `items[].context` (không đụng nhãn).
- zod `ChannelFitResponseSchema` trong packages/shared (route parse lại trong test).

## Trang #/channels (apps/web/src/ChannelsPage.tsx) + nav "Kênh" + link từ #/my-allocation ("Xem đặc tính từng loại kênh")
6 thẻ theo thứ tự response (cố định, KHÔNG sắp theo độ khớp); nhãn bằng chữ + màu slate/amber (không xanh/đỏ); mỗi thẻ: số đo (biến động, sụt giảm sâu nhất, năm tệ nhất, CAGR + nhãn quá khứ), kỳ đo + nguồn, thanh khoản + phí kèm "Tổng hợp tham khảo, ngày 2026-12-03", "Vì sao nhãn này?" (reasons hai kiểm), ngữ cảnh GRI, kênh chưa đo ghi rõ "Chưa đo — giả định"; hồ sơ + ngưỡng + lý do GRI; disclaimer từ response; 404 → CTA làm bảng hỏi.

## Test
- API `channel-fit.test.ts` (10): 401 · 404+#/profile · 200 đúng schema/thứ tự/disclaimer/số đo · scope user (C 404 dù A có hồ sơ; userId trong query bị bỏ qua) · hai hồ sơ khác band → nhãn khác + lý do · ràng buộc "không crypto" → loại theo lựa chọn · GRI Nguy cơ cao: có ngữ cảnh, **nhãn và reasons y hệt GRI thấp** · GRI stale → không thêm + "đã cũ" · GRI thiếu / tắt cờ → lý do · deny-list toàn response (tên ngân hàng động từ SAVINGS_RATES + mã/sản phẩm). Dữ liệu giá **tổng hợp trong thư mục tạm** (không đọc research/data thật; dọn rmSync).
- Web `ChannelsPage.test.tsx` (11): thứ tự theo response (đảo response → đảo trang) · số đo/kỳ đo/nguồn · chưa đo · nhãn "Tổng hợp tham khảo, ngày" ở MỖI thẻ · Vì sao (cả hai kiểm) · **không class xanh/đỏ (emerald/green/rose/red/lime/teal) trên cả trang** · GRI context + note stale · ngưỡng hồ sơ · disclaimer + 404 CTA · deny-list toàn trang · link từ #/my-allocation. (Deny-list web bỏ chữ "etf" khỏi danh sách cấm vì "Quỹ cổ phiếu / ETF" là tên LOẠI kênh theo đặc tả; "quỹ mở" cấm nên đã viết lại thanh khoản thành "quỹ chứng chỉ không niêm yết".)
- **Mutation**: dùng GRI cả khi stale ⇒ 2 FAIL; sắp thẻ theo độ khớp ⇒ 1 FAIL; nhãn "khớp" màu emerald ⇒ 1 FAIL (đã khôi phục).

## Gate toàn repo
typecheck / lint / build 0 · backtest 222 · shared 8 · api 173 (163+10) · web 127 (116+11) = **530/530** · không còn DB si_test*.

## Smoke thật 5173 (admin: hồ sơ 404 → PUT Bảo thủ → PUT Chủ động → DELETE) — dữ liệu thật research/data, GRI thật 60,9 (Nguy cơ cao, phiên 2026-12-03)
| Loại kênh | Bảo thủ (sụt giảm ≤5%, vol ≤5%) | Chủ động (sụt giảm ≤50%, vol không có số) |
|---|---|---|
| Tiền gửi có kỳ hạn | Cân nhắc (khóa kỳ hạn + "cần rút tiền thường xuyên" ⇒ hạ một bậc) | Khớp |
| Quỹ trái phiếu | Cân nhắc (chưa đo) | Cân nhắc (chưa đo) |
| Quỹ cổ phiếu / ETF | Lệch (−42,5% > 7,5%; vol 21,8% > 7,5%) | Khớp (−42,5% ≤ 50%) |
| Cổ phiếu riêng lẻ | Lệch | Khớp (cận dưới) |
| Vàng | Lệch (−19,4% > 7,5%) | Khớp (−19,4% ≤ 50%) |
| Tiền mã hoá | Loại theo lựa chọn ("không muốn sở hữu crypto") | Cân nhắc (−74,7% vượt 50% nhưng trong 1,5× = 75,0%) |
- Thứ tự thẻ cố định ở cả hai hồ sơ; kênh có biến động > 15% có dòng ngữ cảnh GRI, nhãn không đổi; 0 response ≥ 400 và 0 lỗi console trên #/channels (trừ lần mở khi chưa có hồ sơ: 404 đúng như thiết kế, hiện CTA); nav "Kênh" và link từ #/my-allocation hoạt động.
- Ảnh: `si-k1b-conservative.png`, `si-k1b-active.png` (mục "Vì sao" mở).
- **Dọn**: DELETE hồ sơ (200); cuối admin hồ sơ 404 (đã kiểm). Smoke chạy 3 lần, lần nào cũng dọn.

## Lưu ý
- `gri.contextApplied=true` nghĩa là GRI hợp lệ để dùng (còn mới, cờ bật); dòng ngữ cảnh chỉ xuất hiện khi band ≥ Nguy cơ cao và kênh có biến động > 15%.
- Bảng thanh khoản/phí vẫn là tổng hợp thủ công (K1a) — UI đã gắn nhãn "Tổng hợp tham khảo, ngày …" như yêu cầu; BA nên xác nhận dải trước khi công bố.
