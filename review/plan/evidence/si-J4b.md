# si-J4b — tiền tệ theo asset_item.currency + nhãn "vốn đã bỏ vào" (2026-12-03)

Nhánh fix/j4b-currency-basis từ develop ba069eb · chưa push · si-worker@smart-invest. Không commit research/data/* và 2 docs chưa track.

## 1. Tiền tệ đúng theo dữ liệu người dùng nhập
- `computePortfolioSummary` (B3-N32) giờ đọc `asset_item.currency` (chuẩn hoá trim + HOA; "usd" vẫn nhận). Hỗ trợ VND / USD / SJC (khớp CURRENCY_OPTIONS ở Assets UI).
- Giá trị ngoài danh sách ("Khác", tự gõ, NULL) → GIỮ hành vi cũ (suy theo asset_class: crypto=USD, gold=SJC, còn lại VND) và ghi vào **`warnings[]`** `{itemId,itemName,storedCurrency,usedCurrency,reason}` — không đoán thầm. (Cột DB là NOT NULL default 'VND' nên NULL thực tế không xảy ra; vẫn được xử lý cùng nhánh.)
- USD không có tỷ giá → `unpriced` như cũ, không vào tổng.
- `holdings` trả cho J4 mang tiền tệ thật của khoản → **chứng khoán USD vào lớp cổ phiếu Mỹ qua đường API thật** (đường (a) đã kích hoạt; có test + smoke).
- **Rà "suy tiền tệ từ class"** (grep `class_code|classCode|USD|SJC|CLASS_DEFAULTS` toàn apps/ + packages/): chỗ duy nhất suy tiền tệ từ class là summary (đã sửa). `Assets.tsx CLASS_DEFAULTS` chỉ là mặc định gợi ý khi TẠO khoản (người dùng sửa được) — đúng chỗ. Phát hiện thêm → xem VIỆC MỞ #2.

## 2. Nhãn giá trị đúng bản chất (cả API lẫn UI)
Hằng `VALUATION_BASIS="net_invested"` + `VALUATION_BASIS_LABEL` = "Theo vốn đã bỏ vào (giá vốn ròng = tiền đã đưa vào trừ tiền đã rút ra), chưa theo giá thị trường." (không dùng chữ mua/bán để khỏi vướng deny-list).
| Nơi | Thay đổi |
|---|---|
| `/api/portfolio/summary` | `meta.valuationBasis`, `meta.valuationBasisLabel`, thêm `warnings` |
| `/api/my-allocation/gap` | `valuationBasis`, `valuationBasisLabel`, `warnings` (+ zod schema) |
| Engine J4 "Vì sao" | câu sai "Giá trị lấy từ tổng quy đổi VND" → "Giá trị mỗi loại là VỐN ĐÃ BỎ VÀO (giá vốn ròng …), chưa theo giá thị trường, quy đổi VND (…USD nhân tỷ giá gần nhất)" |
| UI gap | dòng `gap-basis` đầu mục + khối `gap-warnings` |
| Dashboard tổng | khi có summary: ghi nhãn `total-basis` "…vốn đã bỏ vào… Không gồm định giá lại hay giá thị trường" (thay câu cũ "tính từ giao dịch (buy/sell/revaluation)" vốn SAI với số summary); cảnh báo `currency-warnings`; breakdown USD ghi "1.000 USD" thay vì "1.000 ₫" (lỗi hiển thị cũ). Câu fallback cũ chỉ còn khi summary lỗi. |
| Weekly digest | dòng "Tổng giá trị quy đổi VND (theo vốn đã bỏ vào, chưa theo giá thị trường)" |

## VIỆC MỞ (không làm trong task này)
1. **"Định giá thị trường cho summary"**: summary chỉ cộng mua/nạp − bán/rút. Đã có sẵn nhưng summary CHƯA dùng: giao dịch `revaluation` (Dashboard client cộng ghi đè giá trị, H3 nhắc định giá ghi loại này) và `price_snapshot` (`listAssetItemsByUser.latestPrice`, Dashboard dùng qty×latestPrice cho khoản auto). Hệ quả: tổng ở Dashboard khi có summary ≠ giá trị từng dòng/bảng phân bổ client tính theo giá thị trường. Đề xuất WP: summary nhận revaluation mới nhất + latestPrice, trả `valuationBasis` theo từng khoản.
2. **X-Ray (`/api/risk-xray`) và Stress-test (`/api/stress-test`)** cộng THÔ `qty×price` theo asset_class, KHÔNG quy đổi tiền tệ (1.000 USD crypto bị cộng như 1.000 VND) và cũng là giá vốn ròng. Lệch với summary. Nên chuyển sang dùng `computePortfolioSummary().holdings`. Chưa sửa (ngoài phạm vi, ảnh hưởng số liệu hiện có của 2 trang).
3. `POST /api/weekly-digest` trả **415** từ UI Dashboard (thấy trong console lúc smoke; probe riêng xác nhận đúng URL đó; có sẵn trước task này, không liên quan thay đổi) — cần xem body/content-type.

## Test
- API `portfolio-summary.test.ts` +5: CK USD 1.000 USD × tỷ giá, CK VND, vàng SJC cộng thẳng; tiền gửi (class cash) bằng USD vẫn nhân tỷ giá và crypto lưu VND KHÔNG bị coi USD; "Khác" → dự phòng + warnings, "usd" thường không cảnh báo; meta ghi vốn đã bỏ vào; USD không tỷ giá → unpriced (dataDir tạm rỗng). Seed cũ (crypto) sửa để khai `currency='USD'` đúng dữ liệu thật.
- API `my-allocation-gap.test.ts` +1: CK USD vào `co_phieu_my` (≈ 1.000×tỷ giá của /summary), CK VND vào `co_phieu_vn`, nhãn vốn đã bỏ vào, why không còn "tổng quy đổi VND".
- Web: Dashboard +1 (nhãn, cảnh báo, "USD: 1.000 USD"), gap +1 (basis + warnings + why).
- **Mutation**: tắt nhánh đọc `asset_item.currency` (quay về suy theo class) ⇒ **5 test FAIL** (4 summary + 1 gap); khôi phục ⇒ 19/19.

## Gate toàn repo
typecheck / lint / build 0 · backtest 176 · shared 8 · api 154 (148+6) · web 109 (107+2) = **447/447** · no DB si_test* · sha1 gri_daily không đổi (5191c69e…).

## Smoke thật 5173 (admin, API 3001 hot-reload; tiền kiểm admin trống)
Hồ sơ (đáp án giữa, nghiêng tắt) + nhóm tạm "SMOKE-J4b": **CK USD** 1.000×1 USD (currency=USD) + **CK VND** 1.000×50.000.
| Kiểm | Kết quả |
|---|---|
| /summary | rate 25.985 (2026-12-03); totalVND **75.985.000 = 50.000.000 + 1.000×25.985** ✔; byCurrency USD 1.000 → 25.985.000, VND 50.000.000; basis net_invested; warnings [] |
| Dashboard | "75.985.000 ₫"; nhãn "Theo vốn đã bỏ vào (giá vốn ròng…), chưa theo giá thị trường. Không gồm định giá lại hay giá thị trường."; "USD: 1.000 USD × 25985 VND/USD = 25.985.000 ₫" (ảnh `si-J4b-dashboard-total.png`) |
| Gap | **cổ phiếu VN 50.000.000 VND 65,8%** và **cổ phiếu Mỹ 25.985.000 VND 34,2%** (trước task này CK USD không bao giờ vào lớp Mỹ); mẫu số 75.985.000; dòng "Giá trị dùng để so sánh: Theo vốn đã bỏ vào…"; "Vì sao" ghi VỐN ĐÃ BỎ VÀO (ảnh `si-J4b-gap-full.png`) |
| **Dọn** | xoá nhóm tạm (204) + hồ sơ (200). **Cuối: admin 0 nhóm, hồ sơ 404, gap 404, totalVND 0** (đã kiểm). Chạy smoke 2 lần (lần 2 sau sửa định dạng USD) — mỗi lần đều dọn sạch. |
