# Trang Tài sản (#/assets) — ghi chú thiết kế khi thực hiện

Bổ sung cho `docs/plan-trang-tai-san-2026-12-04.md` (kế hoạch của leader). Tài liệu này ghi
lại các **quyết định nhỏ worker tự chọn** theo từng task, để leader review và để các task sau
(si-assets-2..4) không phải đoán lại.

## si-assets-1 — nhóm định sẵn (D1) + hộp thoại thêm tài sản (D5)

### Nguồn duy nhất của bộ nhóm
- `packages/shared/src/asset-groups.ts` → `PRESET_ASSET_GROUPS` (10 nhóm, 1:1 với 10 `asset_class`),
  dùng chung cho API (tạo nhóm) và web (tên nhóm tài sản sẽ rơi vào). Không nhân bản danh sách.
- Thứ tự hiển thị = thứ tự trong mảng: Tiền gửi & tiết kiệm · Vàng · Chứng khoán · Crypto ·
  Bất động sản · Bảo hiểm · Khoản cho vay · Nợ · Phương tiện · Khác.
- **Chưa gom bớt nhóm nào** (vd Bảo hiểm/Phương tiện/Khoản cho vay vào "Khác"): giữ 1:1 với
  `asset_class` để dữ liệu cũ và mọi phép tính theo loại (tổng quan, rủi ro, thuế) không đổi.
  Nếu sau này thấy dài, gom ở tầng hiển thị (nhóm hiển thị ≠ loại tài sản) — không gộp ở DB.

### Cách nhóm được tạo
- `POST /api/asset-groups/ensure` (idempotent, theo token): tạo các nhóm còn thiếu, trả về danh sách
  đã sắp thứ tự. Web gọi khi tải trang Tài sản; `ImportWizard` gọi khi tới bước 3.
- `GET /api/asset-groups` **không** tự tạo nhóm (chỉ đọc) — hợp đồng cũ giữ nguyên.
- `POST /api/asset-groups` (tạo nhóm thủ công) còn nguyên route cho ma trận IDOR/audit, UI không dùng.
- `POST /api/asset-items/quick`: `groupId` trở thành **tuỳ chọn** — không gửi thì server đặt tài sản
  vào nhóm định sẵn của loại (tự `ensure` nếu chưa có). Gửi `groupId` thì hành vi cũ.

### Dữ liệu cũ
- Nhóm tự tạo trước đây (`class_code` NULL) **giữ nguyên**, hiển thị cuối trang dưới tiêu đề
  "Nhóm cũ", vẫn xóa được như trước. Không có nút tạo nhóm mới.
- Nhóm cũ **trùng tên** một nhóm định sẵn (vd người dùng từng tự tạo "Vàng") được **nhận** làm
  nhóm của loại đó (`class_code` được gán) — không nhân bản, không mất dữ liệu.
- Nhóm cũ tên khác (vd "Danh mục CK") không tự đổi tên hay gộp — người dùng tự chuyển tài sản nếu muốn.

### Bố cục / hành vi
- Đầu trang: nút **"Thêm tài sản"** mở hộp thoại (`ui/Modal`: role=dialog, aria-modal, giữ focus,
  Escape đóng). Hộp thoại **không có ô chọn nhóm** — chỉ chọn loại tài sản, hiện luôn "Sẽ vào nhóm: …".
- Trong nhóm: chỉ tiêu đề + số tài sản + danh sách. Không còn form thêm nằm sẵn.
- Nút trong từng dòng tài sản: **Sửa** · **Xóa** · **Ghi giao dịch** (form chỉ hiện khi bấm).
- Nhóm định sẵn rỗng: một dòng gọn "Chưa có tài sản trong nhóm này." + nút "Thêm vào nhóm này"
  (mở hộp thoại đã chọn sẵn loại của nhóm).
- Tổng giá trị theo nhóm **để dành cho si-assets-2** (D4), vì cần thống nhất nguồn số trước.

### Thay đổi ngoài trang Tài sản (cần leader lưu ý khi review)
- `apps/web/src/ImportWizard.tsx`: bước 3 gọi `ensure` và chọn sẵn nhóm "Chứng khoán" (CSV CTCK là
  chứng khoán). Lý do: người dùng mới chưa từng vào trang Tài sản vẫn phải có nhóm để nhập CSV.
- `apps/api/drizzle/meta/_journal.json`: `when` của migration `0008` đặt = max hiện có + 1, theo đúng
  hướng dẫn trong `apps/api/src/migrations-journal.test.ts` (mốc `when` cũ nằm ở tương lai nên mốc
  "bây giờ" của drizzle-kit sẽ bị migrator bỏ qua im lặng). SQL và snapshot vẫn do drizzle-kit sinh.

### Test đã đổi (kèm lý do)
- `apps/web/src/App.test.tsx`: mốc nhận diện trang Tài sản đổi từ tiêu đề "Thêm nhóm tài sản" sang
  nút "Thêm tài sản" — form tạo nhóm đã bị bỏ theo D1.
- `e2e/smoke.spec.ts`: bước "tạo nhóm + khoản" đổi thành "thêm khoản qua hộp thoại"; bước nhập CSV
  chọn nhóm "Chứng khoán (cổ phiếu/quỹ/ETF)" thay cho "Danh mục E2E".
- Nhãn nút giao dịch trong dòng tài sản: "+ Giao dịch" → "Ghi giao dịch" (theo cách gọi trong D5).
