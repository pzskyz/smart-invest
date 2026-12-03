# si-J5b — Sửa Sharpe vol≈0 + UI hồ sơ nhà đầu tư + "Phân bổ của TÔI" (2026-12-03)

Nhánh feat/j5b-ui từ develop a10ab1c · chưa push · người làm: si-worker@smart-invest

## Commit
| SHA | Nội dung |
|---|---|
| 55faafa | **Bước 0**: Sharpe = null khi biến động năm hoá < 1e-9 |
| 721f75c | UI: #/profile, #/my-allocation, thẻ Dashboard, nav, test web |
| (commit cuối) | chỉnh độ tương phản + 1 khoảng trắng; evidence + 2 ảnh |

## Bước 0 — Sharpe vol≈0 (commit riêng)
- `packages/backtest/src/engine.ts`: `SHARPE_MIN_VOLATILITY = 1e-9` (export); `volatility < 1e-9` → `sharpe = null` (trước: chia cho std ~1e-15 ra 4,87e12 cho lớp tiền gửi). Kiểu `BacktestReport.sharpe`/`BacktestModelResult.sharpe`/metrics J2/J3 = `number | null`; zod `MyAllocationResponseSchema` dùng `.nullable()`; câu "why" ở API ghi "không áp dụng (không biến động)".
- UI: "—" + tooltip "không biến động — Sharpe không áp dụng" (cả trang Phân bổ lẫn bảng Model Lab).
- Test biên (`packages/backtest/test/sharpe-null.test.ts`, 4 test): giá đứng yên → null; lãi kép đều từng ngày (vol ~1e-15) → null; chuỗi có biến động thật → số hữu hạn; dataset thật: perClass tiền gửi null, các lớp khác là số. Thêm 1 assert ở test API my-allocation.

## UI
| Phần | Nội dung |
|---|---|
| #/profile | Wizard 1 câu/bước, render **từ GET /questions** (không hardcode), "Tiếp" khoá tới khi chọn, Quay lại giữ lựa chọn, bước Xem lại (sửa từng câu) rồi PUT. Đã có hồ sơ: bậc + tổng điểm + dải + ràng buộc + **bảng điểm từng câu**, công tắc "Nghiêng theo GRI" (PUT giữ nguyên đáp án), Sửa (wizard điền sẵn), Xoá 2 bước (nút → hộp xác nhận, Huỷ không gọi API, Xác nhận mới DELETE thật). |
| #/my-allocation | Bậc + mẫu; bảng dải % + tỷ trọng giữa dải + thanh; lớp bị loại ("Bị loại") + ghi chú; chỉ số backtest kèm `pastLabel` nổi bật + giai đoạn; bảng từng lớp; Giả định / Giới hạn; Nghiêng GRI (GRI/ngày/band/nhãn "dữ liệu cũ"; tắt → "Đã tắt nghiêng"; áp dụng → bảng trước/sau/điều chỉnh + lý do từng dòng + so sánh có/không nghiêng; không áp → lý do guard); "Vì sao" từng mục `<details>` + nút Mở/Đóng tất cả; disclaimer luôn hiện (từ response; 404 dùng bản dự phòng). 404 → CTA "Làm bảng hỏi 10 câu" → #/profile. |
| Dashboard | Thẻ "Hồ sơ đầu tư của bạn: <bậc>" + link, hoặc CTA làm bảng hỏi; lỗi API → ẩn thẻ. |
| Nav | Thêm "Hồ sơ", "Phân bổ". |
| api.ts | `HttpError` (có `status`, vẫn là `Error`) để phân biệt 404 — các nơi cũ không đổi hành vi. |
| Kiểu dáng | Cùng bộ lớp với XrayPage (thẻ tối trên nền mặc định). Ảnh chụp đầu tiên cho thấy chữ tiêu đề đen trên thẻ tối (nền trang mặc định là trắng, không có nền tối toàn cục) nên mình thêm `text-slate-100` cho thẻ và đổi các hộp cảnh báo sang nền đặc. Trang cũ như Rủi ro vẫn có vấn đề này (chưa sửa, ngoài phạm vi). |

## Test web (vitest + testing-library; 78 → 99)
`InvestorProfilePage.test.tsx` (8): wizard đủ 3 bước + PUT đúng body; Tiếp khoá; Quay lại giữ lựa chọn; Xem lại → Sửa câu; kết quả + bảng điểm từng câu + link; công tắc → PUT; Sửa → điền sẵn; xoá 2 bước (không DELETE tới khi xác nhận, Huỷ không xoá, 1 DELETE thật rồi về wizard trống); lỗi 500; disclaimer từ API.
`MyAllocationPage.test.tsx` (13, gồm 3 test thẻ Dashboard): render từ response mock; **Sharpe null → "—" + tooltip, không "e+"/NaN**; nghiêng áp dụng (trước/sau/điều chỉnh/lý do); tắt; không áp/stale; lớp bị loại; Vì sao mở/đóng tất cả; disclaimer từ response; **404 → CTA #/profile**; 500; thẻ Dashboard (có hồ sơ / 404 / lỗi).
**Deny-list toàn trang** (`expectNoDenied`: tên mã/quỹ/sản phẩm như bộ J1–J3 + từ mua/bán/**nên**/khuyến nghị đứng riêng) chạy ở: wizard, xem lại, kết quả hồ sơ, phân bổ bình thường, phân bổ có nghiêng, trang 404. Nó bắt đúng 1 lỗi thật trong chữ của mình ("…nên chưa tính được…") và đã sửa.
Lưu ý dữ liệu: câu hỏi thật của J1 có đáp án "Mua thêm vì rẻ hơn" / "Bình tĩnh xem cơ hội mua thêm" và mục Giả định của J2 có "GC=F", "SJC/nhẫn", "S&P 500". Đó là chữ của engine/API (J1/J2 đã gộp), UI hiển thị nguyên văn; test deny-list dùng dữ liệu mock trung tính nên không đo phần này. Cần thì leader quyết có chỉnh engine không.

## Gate (toàn repo)
| Gate | Kết quả |
|---|---|
| typecheck / lint / build | exit 0 |
| backtest | 154/154 (150 + 4) |
| shared | 8/8 |
| api | 126/126 |
| web | 99/99 (78 + 21) |
| Tổng | 387/387 |
| DB rác si_test% | không còn |
Không chạy `npm ci` trong thư mục chính (lock không đổi). `npm run build` ghi lại dist/ của packages (nhánh này) — tsx watch của API đọc dist nên đang chạy mã nhánh này (chỉ khác develop ở Sharpe null).

## Smoke thật trên http://localhost:5173 (Playwright python sẵn có, chromium headless, API 3001/si_dev)
Đăng nhập admin bằng file credentials (đọc trong script, không in/ghi mật khẩu). Chạy 2 lần; lần 1 xanh toàn bộ, lần 2 (ngay sau khi mình sửa CSS, Vite đang HMR) timeout giữa chừng và để lại 1 hồ sơ — mình đã **xoá hồ sơ đó bằng UI** rồi chạy lại: xanh toàn bộ.
| Bước | Kết quả |
|---|---|
| Admin lúc bắt đầu | CHƯA có hồ sơ (script dừng nếu thấy hồ sơ có sẵn, không đụng) |
| #/my-allocation khi chưa hồ sơ | CTA hiện |
| Dashboard | Thẻ "Chưa có hồ sơ — … Làm bảng hỏi →" |
| Wizard | 10/10 câu (chọn đáp án thứ 3), Xem lại 10 dòng, Lưu → "Cân bằng", 10 dòng điểm từng câu |
| #/my-allocation | tiền gửi 40–55% → 46,3% · vàng 10–20% → 14,6% · cổ phiếu VN 15–30% → 22,0% · cổ phiếu Mỹ 10–20% → 14,6% · crypto 0–5% → 2,4%; CAGR 13,1% · biến động 5,6% · sụt giảm tối đa 12,5% · Sharpe 1,01 · hồi phục 77 phiên; 12 mục "Vì sao" (Mở tất cả mở đủ 12) |
| Sharpe lớp tiền gửi | "—", tooltip "không biến động — Sharpe không áp dụng" (trước: 4,87e12) |
| GRI thật | 60,5 (Nguy cơ cao) phiên 2026-11-06, nhãn "dữ liệu cũ" → không nghiêng, lý do guard L2 |
| Tắt nghiêng | switch true → false; trang Phân bổ ghi "Đã tắt nghiêng theo GRI" |
| Dashboard có hồ sơ | "Hồ sơ đầu tư của bạn: Cân bằng" |
| Xoá | Hộp xác nhận hiện; Xác nhận → wizard trống + "Đã xoá hồ sơ và đáp án của bạn."; #/my-allocation lại ra CTA |
| **Kết thúc** | **Tài khoản admin TRỐNG hồ sơ** (đã kiểm lại) |
Console trình duyệt chỉ có 401 (trước đăng nhập) và 404 (các lần gọi hồ sơ/phân bổ khi chưa có hồ sơ — đúng thiết kế, UI xử lý).
Ảnh: `review/plan/evidence/si-J5b-profile.png` (kết quả hồ sơ), `review/plan/evidence/si-J5b-my-allocation.png` (trang Phân bổ; thanh nav nằm giữa ảnh là do chụp full-page với nav sticky).

## Chưa làm / lưu ý
- Nhánh nghiêng GRI chưa được thấy trên smoke thật vì GRI thật đang stale (06/11) — chỉ kiểm bằng test có dữ liệu mock (áp dụng/tắt/stale).
- Chưa kiểm trình duyệt khác ngoài chromium; chưa kiểm responsive hẹp (<640px) ngoài lớp Tailwind sẵn có.
- Nền trang mặc định trắng + thẻ tối là kiểu sẵn có của app; mình không đổi giao diện toàn cục.
