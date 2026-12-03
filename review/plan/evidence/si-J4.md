# si-J4 — Gap analysis TOÀN gia sản vs "Phân bổ của TÔI" (2026-12-03)

Nhánh feat/j4-gap từ develop 0cac484 · chưa push · người làm: si-worker@smart-invest
Không commit research/data/* và 2 file docs chưa track của leader. sha1 gri_daily.csv trước/sau gate: 5191c69e… (không đổi).

## Đã làm
| # | Thay đổi |
|---|---|
| 1 | **Engine PURE** `packages/backtest/src/allocation-gap.ts` (`computeAllocationGap`, `mapHolding`, hằng `J4_ASSET_CLASS_MAPPING`, `OUTSIDE_GROUP_LABELS`, `GAP_FLAG_THRESHOLD=5`), export qua barrel. Không DB/IO, deterministic. |
| 2 | **Mapping** 10 asset_class → 5 lớp J2: cash→tien_gui · gold→vang · crypto→crypto · securities VND→co_phieu_vn · securities USD→co_phieu_my (ghi rõ GIẢ ĐỊNH theo tiền tệ, trong `note` + "Vì sao"). BĐS/phương tiện/bảo hiểm/cho vay-phải thu/khác → nhóm "ngoài phạm vi" hiển thị riêng kèm giá trị. Nợ phải trả → hiển thị riêng, KHÔNG trừ mẫu số. Mã lạ → "khác" (không văng lỗi). |
| 3 | **Mẫu số** = tổng 5 lớp trong phạm vi. Mỗi lớp: % hiện tại, dải (hiệu lực), tỷ trọng giữa dải, lệch điểm % so với MÉP GẦN NHẤT của dải (trong dải = 0; trên dương, dưới âm), VND để về mép (mẫu số giữ nguyên), cờ khi |lệch| > 5. Nghiêng GRI bật: dải + mục tiêu dịch theo (tỷ trọng sau − trước nghiêng). Lớp bị ràng buộc loại: dải hiệu lực 0–0. |
| 4 | **unpriced** từ B3-N32 tách riêng: số lượng + lý do, không vào mẫu số; chỉ có unpriced → state `no_in_scope` (không "empty"). |
| 5 | **Dùng kết quả B3-N32, không quy đổi lại**: tách `computePortfolioSummary(db,userId,dataDir)` ra khỏi route `/api/portfolio/summary` (route giữ nguyên response, test cũ pass) trả thêm `holdings` theo asset_class; route gap gọi đúng hàm này. Dựng "Phân bổ của TÔI" tách thành `buildMyAllocation(row)` dùng chung `/api/my-allocation` (behaviour giữ nguyên) và gap — không viết lại J1/J2/J3. |
| 6 | **API** `GET /api/my-allocation/gap` (auth, scope theo token, KHÔNG nhận userId): chưa hồ sơ → 404 y hệt my-allocation (body giống hệt, có test); chưa tài sản → 200 `state:"empty"` + `importHint` trỏ #/import; chỉ BĐS → 200 `no_in_scope`. Zod `MyAllocationGapResponseSchema` trong packages/shared. |
| 7 | **UI** `AllocationGapSection.tsx` trong `#/my-allocation` ("So với tài sản hiện có"): bảng 5 lớp (hiện có VND, % hiện tại, dải, lệch, cờ), thanh hiện tại vs dải (có `aria-label`), trạng thái luôn có CHỮ (Trong/Trên/Dưới dải — không chỉ màu), câu mô tả cho loại bị cờ, nhóm ngoài phạm vi, nợ, unpriced, trạng thái rỗng + nút #/import, "Vì sao" + bảng quy loại, disclaimer. Mục tải độc lập: lỗi gap không làm hỏng phần còn lại của trang. |
| 8 | Wording: "lệch so với phân bổ BẠN chọn", "để về trong dải cần thêm/bớt khoảng X VND ở loại Y". Chỉ LOẠI tài sản; deny-list (tên mã/quỹ/sản phẩm + mua/bán/nên/khuyến nghị/khuyên) chạy trên TOÀN JSON output engine + route và toàn mục UI. |

## Test mới
- Engine `allocation-gap.test.ts` (22): mapping đủ 10 class + từng luật + mã lạ; trong dải = 0; đúng mép = trong dải; trên/dưới dải (số VND + câu); lệch đúng 5 → không cờ, 5,01 → cờ; toàn tiền gửi; chỉ BĐS (mẫu số 0, không NaN); rỗng; ngoài phạm vi/nợ không vào mẫu số; USD vs VND; unpriced; giá trị ≤0/NaN; lớp bị loại; nghiêng GRI bật/tắt (dải dịch); chạy trên 5 template J2 thật; deny-list; deterministic.
- API `my-allocation-gap.test.ts` (10): 401, 404 (=my-allocation), rỗng, số khớp /summary (crypto = đúng amountVND USD của summary), BĐS/nợ riêng, cờ + câu "cần bớt khoảng … VND", scope user (B không thấy tài sản của A), chỉ BĐS, nghiêng bật/tắt (GRI giả lập 85), deny-list, schema zod.
- Web (+8 trong `MyAllocationPage.test.tsx`): bảng/trạng thái chữ/cờ, câu mô tả, ngoài phạm vi+nợ+unpriced, Vì sao+mapping+disclaimer+deny-list, rỗng + link, chỉ ngoài phạm vi, gap 404 (ẩn nội dung) / 500 (báo lỗi trong mục), ghi chú nghiêng.
- **Mutation** (đảo thử engine rồi chạy lại, trả về nguyên trạng, 22/22 xanh): `>`→`>=` ở cờ ⇒ 2 test FAIL; trừ nợ vào mẫu số ⇒ 1 FAIL; lệch tính tới giữa dải thay vì mép ⇒ 2 FAIL.

## Gate toàn repo
typecheck / lint / build exit 0 · backtest 176 (154+22) · shared 8 · api 148 (138+10) · web 107 (99+8) = **439/439**. Hàng rào `no-real-data-writes` vẫn xanh; không còn DB `si_test*`.

## Smoke thật http://localhost:5173 (Playwright, chromium headless, API 3001 hot-reload nhánh này, DB si_dev)
Script đọc credentials từ file (không in); tiền kiểm: admin PHẢI trống (không hồ sơ, 0 nhóm) nếu không thì dừng.
| Bước | Kết quả |
|---|---|
| Đầu | admin: hồ sơ 404, 0 nhóm tài sản; `GET /gap` → **404** |
| Wizard 10 câu (đáp án thứ 3) | bậc "Cân bằng" |
| Có hồ sơ, chưa tài sản | mục hiện trạng thái rỗng + link `#/import` (ảnh `si-J4-gap-empty.png`) |
| Thêm tài sản mẫu (qua API, nhóm tạm "SMOKE-J4"): tiền gửi 400tr, vàng 10×8tr=80tr, chứng khoán VND 50tr, BĐS 2 tỷ | **Mẫu số 530.000.000 VND · 2 loại lệch > 5 điểm %** |
| Hàng | tiền gửi 75,5% (dải 46–61%) **Trên dải +14,5** ⚠; vàng 15,1% (14–24%) Trong dải; cổ phiếu VN 9,4% (9–24%) Trong dải; cổ phiếu Mỹ 0% (6–16%) **Dưới dải −6,0** ⚠; crypto 0% (0–5%) Trong dải |
| Câu | "Loại tiền gửi: 75,5% — trên dải 46–61% (lệch so với phân bổ BẠN chọn: 14,5 điểm %). Để về trong dải cần bớt khoảng 76.699.470 VND ở loại này." / "…cổ phiếu Mỹ … cần thêm khoảng 31.800.000 VND ở loại này." |
| Ngoài phạm vi | "bất động sản: 2.000.000.000 VND" (không vào mẫu số) |
| Nghiêng GRI | **đang áp dụng thật** (GRI hôm nay 60,9 đã tươi): dải dịch so với mẫu gốc 40–55 → 46–61 — nhánh tilt thấy lần đầu trên dữ liệu thật; có ghi chú "Dải đã dịch theo nghiêng GRI" |
| "Vì sao" mở | 11 dòng bảng quy loại; disclaimer có |
| **Dọn** | lần chạy đầu bước dọn trong script lỗi 400 (gửi DELETE kèm content-type JSON không body) nên để lại nhóm tạm + hồ sơ; mình chạy script dọn riêng: xoá nhóm "SMOKE-J4" (chỉ nhóm tên đó) + hồ sơ. **Cuối: admin 0 nhóm, hồ sơ 404, gap 404, /summary totalVND = 0** (đã kiểm lại). Script đã sửa lỗi content-type. |
Ảnh: `si-J4-gap.png` (mục, chụp phần tử — thanh nav sticky đè lên mép trên ảnh, chỉ là hiệu ứng chụp), `si-J4-gap-empty.png`, `si-J4-my-allocation-full.png` (cả trang).
Console trình duyệt có 401/404 ngoài ý muốn? Chỉ các 401 lúc chưa đăng nhập và 404 "chưa có hồ sơ" có chủ đích; không có lỗi JS.

## Giới hạn / lưu ý cho leader
- **Chứng khoán USD chưa xảy ra qua B3-N32**: `computePortfolioSummary` (giữ nguyên quy tắc cũ) suy tiền tệ từ asset_class (crypto=USD, gold=SJC, còn lại=VND), không đọc `asset_item.currency`; nên mọi "securities" hiện vào lớp cổ phiếu VN. Luật securities+USD→co_phieu_my đã cài + test ở engine nhưng đường API chưa kích hoạt được tới khi B3-N32 tôn trọng `asset_item.currency`. Không sửa vì spec J4 yêu cầu dùng nguyên kết quả B3-N32; đề xuất WP nhỏ riêng nếu muốn.
- Giá trị tài sản lấy "net invested" (mua − bán) như B3-N32, không phải giá thị trường hiện tại — kế thừa từ summary.
- Dải mục tiêu khi nghiêng = dải gốc + (tỷ trọng sau − trước nghiêng) của lớp đó, cắt trong [0,100]. Đây là quy ước của J4 (ghi trong "Vì sao"); nếu muốn quy ước khác (vd chỉ so với điểm giữa sau nghiêng) cần chốt.
- Chưa động tới cron/dữ liệu thật; không push.
