# si-correctness-sweep (2026-12-03)

Nhánh fix/correctness-sweep từ develop 04499fc · chưa push · si-worker@smart-invest. research/data không đổi (sha1 gri_daily 5191c69e… trước/sau).

## 1. X-Ray + Stress-test quy đổi tiền tệ
- `risk-xray` và `stress-test` bỏ SQL cộng thô `qty×price` theo class; dùng `computePortfolioSummary().holdings` (đã quy đổi VND theo `asset_item.currency`) + helper mới `aggregateHoldingsByClass`. Response thêm `valuationBasis`, `valuationBasisLabel` ("vốn đã bỏ vào … chưa theo giá thị trường"), `unpriced`, `warnings`. `buildApp(db,{dataDir})` truyền xuống risk-xray.
- Test API: X-Ray CK VND 50tr + crypto 1.000 USD ⇒ `totalAmount = 50tr + 1.000×rate` (không phải 50.001.000) và `byFactor` = engine chạy trên số đã quy đổi, KHÁC kết quả cộng thô; Stress ⇒ `scenarios` = `computeStressTest` trên số đã quy đổi, KHÁC cộng thô (cùng tmpdir dataDir, bản sao usdvnd.csv/vnindex.csv).
- **Mutation**: bỏ phép nhân tỷ giá trong `holdings` ⇒ 5 test FAIL (2 xray, 1 stress, 2 gap); khôi phục ⇒ xanh.
- **Lỗi thật phát hiện thêm khi smoke**: trang X-Ray gọi `GET /api/risk-xray` KHÔNG kèm `userId` ⇒ route trả 400 ⇒ **trang X-Ray trên UI thật không bao giờ tải được** (chỉ stress-section chạy). Đã sửa (gửi userId của người đăng nhập; test bắt lỗi trước khi sửa: 2 FAIL → xanh). Thêm hiển thị nhãn vốn đã bỏ vào + cảnh báo tiền tệ trên X-Ray và Stress.

## 2. weekly-digest 415 — nguyên nhân thật
- Nguyên nhân: `http()` (apps/web/src/api.ts) gắn `"Content-Type"` rồi `Object.assign(headers, init.headers)`; Dashboard truyền `"content-type"` (thường) ⇒ 2 khoá khác hoa/thường ⇒ `fetch` gộp thành `application/json, application/json` ⇒ Fastify **415**. Route KHÔNG lỗi.
- Tái hiện TRƯỚC khi sửa: `api.http.test.ts` → 2 FAIL ("application/json, application/json"; "Bearer tok, Bearer other" — Authorization cũng bị nhân đôi nếu caller truyền tên thường). `weekly-digest.test.ts` (API): 1 header → 200; header nhân đôi → 415 (chứng minh phía server đúng), 401 không token.
- Sửa ở CLIENT (đúng chỗ): `http()` dùng `Headers` (không phân biệt hoa/thường, caller ghi đè chứ không nhân đôi); bỏ header thừa ở Dashboard. Test cũ App.test đọc header dạng object → đổi sang `new Headers(...)`.
- **Phát hiện thêm**: `fetchGriCurrent` gọi `/api/gri/current` KHÔNG kèm Bearer (route cần auth ⇒ 401) ⇒ Dashboard không có GRI. Đã thêm `getAuthHeaders()` + test.
- Xác nhận console trên 5173 (admin có dữ liệu): Dashboard và #/xray — **0 response ≥ 400, 0 lỗi console**; card "Tổng hợp tuần" render. (Trước: 415 ở Dashboard, 400 ×2 ở X-Ray, 401 ở gri/current.)

## 3. loadCsvDir đè ticker (si-fix-csv-ticker-collision)
- Quét toàn research/data: **duy nhất 1 trùng: BTC = `btc_usd.csv` (2.494 dòng, 2020-01-01→2026-10-29) vs `crypto_btc.csv` (366 dòng, 2025-12-04→2026-12-03)**. Cũ: sort tên file ⇒ crypto_btc đè btc_usd ⇒ BTC chỉ còn 1 năm.
- Callers không lọc file: `goal-plan.ts` (cache cả thư mục), `gri.ts runGriDaily`, `scripts/gri-sentiment-rerun.ts`. Caller lọc sẵn: `investor-profile.ts` (J2_PRICE_FILES, 5 file — không trùng). Backtest/stress/life-stage không dùng loadCsvDir(dir).
- **Quy tắc mới** (`loadCsvDir(dir, files?, {onCollision?})` + `loadCsvDirWithReport` trả `collisions[]`):
  - danh sách file TƯỜNG MINH mà ticker trùng ⇒ **ném lỗi** nêu ticker + file;
  - quét cả thư mục ⇒ `"longest"`: giữ chuỗi **nhiều dòng nhất**; hòa ⇒ ngày cuối muộn hơn; hòa ⇒ tên file theo chữ cái. Luôn `console.warn` + có trong báo cáo — không còn ghi đè thầm.
- **Không đổi GRI** (chứng minh): (a) GRI chỉ dùng MARKET/MACRO/CPI tickers, không có BTC; (b) test `csv-loader.test.ts`: `scoreDaily` từng ngày GIỐNG HỆT dù BTC là chuỗi dài hay chuỗi cũ 1 năm; (c) chạy `runGriDaily` (loader mới) trên BẢN SAO gri_daily.csv thật: dòng 2026-12-03 = `2026-12-03,60.93784371567201,32.57,15.87,0.5242,2026-12-02,2024,2026-12-03` **giống từng byte** dòng cron (loader cũ) ghi; 8 dòng còn lại giống hệt; file thật không đổi.
- **Thứ thay đổi: Goal Planner có crypto** (đây chính là bản sửa): ví dụ seed 42, 500 kịch bản, mục tiêu 10%/năm, 5 năm, 70% VNINDEX + 30% BTC: BTC 366→2.494 dòng; xác suất đạt mục tiêu **32,0% → 69,2%**, P50 **125,9tr → 196,3tr**, P10 71,7tr → 107,3tr, P90 246,8tr → 330,4tr. Lưu ý đây phản ánh cửa sổ lịch sử dài hơn (2020→2026) chứ không phải dự báo; leader nên biết số Goal Planner với crypto đã thay đổi.
- Test mới `csv-loader.test.ts` (8): giữ dài nhất bất kể thứ tự tên, 2 quy tắc hòa, cảnh báo console, lỗi khi danh sách tường minh trùng, `onCollision` ghi đè, không trùng ⇒ không cảnh báo + file không phải chuỗi giá bị bỏ qua; dữ liệu thật BTC > 2.000 dòng từ 2020; GRI bất biến. **Mutation** (đảo thứ tự xếp hạng ⇒ giữ chuỗi NGẮN) ⇒ 3 FAIL.
- Việc nhỏ còn lại: `btc_usd.csv` dừng ở 2026-10-29 trong khi `crypto_btc.csv` tới 12-03 — nên gộp/làm tươi nguồn BTC (không đổi trong task này).

## Gate toàn repo
typecheck / lint / build 0 · backtest 184 (176+8) · shared 8 · api 160 (154+6) · web 116 (109+7) = **468/468** · không còn DB si_test*.

## Smoke thật 5173 (admin trống → CK VND 50tr + crypto 1.000 USD)
- /summary & /risk-xray: **75.985.000** (= 50tr + 1.000×25.985) ✔; /stress-test 3 kịch bản, basis net_invested.
- Dashboard: tổng 75.985.000 ₫ + nhãn; card "Tổng hợp tuần" render; 0 lỗi mạng/console.
- #/xray: "Điểm 73 · Tổng danh mục 75.985.000 ₫ · nhãn vốn đã bỏ vào"; bảng Thị trường 56,6% / Tâm lý 23,5% / Tín dụng 19,9%; stress section hiện; 0 lỗi (ảnh `si-sweep-xray.png`).
- **Dọn**: xoá nhóm tạm (204); cuối admin 0 nhóm, hồ sơ 404, totalVND 0 (đã kiểm). Smoke chạy 3 lần, lần nào cũng dọn.
