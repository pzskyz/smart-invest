# Plan refactor UI — Smart Invest web (04/12/2026)

> **TRẠNG THÁI: XONG 04/12** — si-ui-0..5 đã merge `develop` (đến `f9361a0`), full gate xanh (build, typecheck, lint, test 253+8+206+214, e2e 4/4, tương phản thật 616 màu đạt AA, 16 route không tràn ở 375px). Tài liệu dùng: `docs/ui-design-system.md`. Còn lại: `packages/shared` còn bảng màu band nền sáng (`textClass/badgeClass/barClass`, dùng cho Telegram/bot — web không dùng nữa).

Người giao: phil-si-leader@smart-invest · Người làm: m3f-si-worker-1 · Phạm vi: `apps/web` (không đụng `apps/api`, `packages/*` trừ khi nêu rõ).

## 1. Hiện trạng (đã khảo sát)
- 15 trang trong `routes.tsx`, ~9,6k dòng (cả test). Dashboard 680 dòng, GoalPlanner 531, InvestorProfilePage 453, ImportWizard 402, ModelLab 399, MyAllocationPage 397.
- **Không có design system**: mọi trang tự viết Tailwind. Chuỗi lặp nhiều nhất: `rounded-lg bg-slate-900 p-4` (15 lần), `text-lg font-semibold` (21), `text-sm text-slate-400` (20), các ô bảng `py-2 text-right` (60+). Mỗi trang tự dựng bảng, thẻ, nút, ô nhập.
- **Giao diện lệch chủ đề**: app nền tối nhưng LoginPage, GoalPlanner, ModelLab, InvestorProfilePage, AllocationGapSection còn dùng lớp nền sáng (`bg-white`, `bg-blue-600`, `text-red-600`) → trộn sáng/tối, đỏ/xanh lẫn với quy tắc màu trung tính.
- **Điều hướng phẳng 15 nút** trên 1 hàng, không nhóm, không responsive (tràn trên màn hình hẹp), không có chuông thông báo ở khung chung (chuông chỉ nằm trong Dashboard), tiêu đề tab luôn là "smart-invest".
- Không có thành phần dùng chung cho trạng thái: tải (`Đang tải…` trần), lỗi (mỗi trang một kiểu), rỗng.
- Mật độ thông tin cao, ít phân cấp: trang dài, khó quét.

## 2. Mục tiêu
1. Một hệ thiết kế nhỏ (token + bộ thành phần) dùng cho mọi trang; **xoá lớp màu sáng/lệch**.
2. Khung ứng dụng mới: điều hướng **nhóm theo nhiệm vụ**, responsive (thanh bên ≥ md; menu trượt trên mobile), chuông thông báo + tài khoản ở thanh trên, tiêu đề tab theo trang, skip-link, focus rõ.
3. Mọi trang có đủ 3 trạng thái nhất quán (đang tải / lỗi có "Thử lại" / rỗng có hướng dẫn).
4. Dùng được trên 375 px (không cuộn ngang toàn trang; bảng cuộn ngang trong khung).
5. Giữ nguyên hành vi, API và **toàn bộ test hiện có** (160 test web) — refactor không đổi nghiệp vụ.

Ngoài phạm vi: đổi API, thêm tính năng, thư viện UI lớn (không thêm MUI/Chakra/shadcn…), đổi router (giữ hash-route + `routes.tsx`), i18n.

## 3. Ràng buộc BẮT BUỘC
- **Pháp lý**: không từ ngữ mua/bán/nên/khuyến nghị; không giá mục tiêu; **màu trung tính** — không dùng đỏ/xanh lá để ám chỉ tốt/xấu hay lãi/lỗ (dùng dấu +/−, mũi tên, nhãn chữ; nhấn bằng một màu nhấn duy nhất). Disclaimer hiện có của từng trang phải còn nguyên, không bị ẩn sau tab/accordion đóng.
- Test hiện có là hợp đồng: giữ nguyên `data-testid`, `aria-label`, nhãn chữ mà test dùng. Cần đổi → sửa test cùng commit và ghi lý do.
- Không thêm dependency runtime (React 19 + Tailwind 4 là đủ). Dev-dependency cần thật thì hỏi leader.
- Mã nguồn tiếng Việt có dấu cho chữ hiển thị; tên biến/tệp tiếng Anh.
- **Không secret** (token, mật khẩu) trong code/commit/tin bus.

## 4. Kiến trúc đích
```
apps/web/src/
  ui/                  # bộ thành phần dùng chung (mới)
    tokens: định nghĩa trong index.css bằng @theme (màu, bo góc, khoảng cách, cỡ chữ)
    Card, Section(Title), PageHeader, Stat, Badge, Button, LinkButton, Field(Input/Select/Textarea + label + hint + error),
    DataTable (bảng có scroll ngang, cột số căn phải tabular-nums), Notice (info/warn — trung tính),
    Disclaimer, LoadState (loading|error+retry|empty), Skeleton, Tabs, Modal/Drawer (nếu cần)
  shell/               # khung ứng dụng (mới)
    AppShell, SideNav (nhóm), TopBar (chuông + tài khoản), nav-config.ts (nhóm ↔ route id)
```
**Nhóm điều hướng đề xuất** (id route giữ nguyên):
| Nhóm | Trang |
|---|---|
| Tổng quan | dashboard |
| Tài sản | assets, import, my-allocation, xray, tax |
| Hồ sơ & mục tiêu | profile, goal-planner, channels |
| Cổ phiếu | stock-screen, watchlist (+ stock/<MÃ> ẩn) |
| Thị trường & mô hình | gri, model-lab |
| Tài khoản | privacy (Dữ liệu) |
Chuông thông báo chuyển lên TopBar (mọi trang đều thấy); Dashboard giữ phần nội dung, bỏ chuông cục bộ nếu trùng. Nhóm đang chứa trang hiện tại luôn mở.

## 5. Các bước (làm tuần tự, mỗi bước 1 commit hoặc vài commit nhỏ, mỗi bước xanh test web + tsc + lint)
| Task | Nội dung | Nghiệm thu |
|---|---|---|
| **si-ui-0** | Token (`@theme` trong index.css) + bộ `ui/` (Card, Section, PageHeader, Stat, Badge, Button, Field, DataTable, Notice, Disclaimer, LoadState, Skeleton). Mỗi thành phần có test render + a11y cơ bản (label, role). Trang demo ẩn `#/ui` **chỉ ở dev** (`import.meta.env.DEV`). | Test mới xanh; không trang cũ nào bị đổi hành vi; trang `#/ui` không có trong bản build. |
| **si-ui-1** | `shell/`: AppShell + SideNav nhóm + TopBar (chuông + tài khoản + đăng xuất); thay nav trong `App.tsx`; `document.title` theo trang; skip-link; menu trượt mobile; `aria-current`; điều hướng bàn phím. Cập nhật `App.test`, `routes.test`. | Mọi route vẫn vào được; ≤ 375 px không tràn; chuông hiện ở mọi trang. |
| **si-ui-2** | Chuyển lô A: LoginPage (bỏ màu sáng, thêm tab đăng nhập/đăng ký rõ ràng), Dashboard (tách ≤ 250 dòng/tệp: TotalValue, Allocation, Fund, Reminders, Savings, Digest), Assets + `asset-page/*`. | 3 trang dùng `ui/`; xoá lớp màu sáng/đỏ/xanh; test cũ xanh. |
| **si-ui-3** | Lô B: InvestorProfilePage (wizard + toggle), MyAllocationPage + AllocationGapSection, GoalPlanner, ModelLab, ChannelsPage. | Như trên. |
| **si-ui-4** | Lô C: StockScreenPage, StockDetailPage, WatchlistPage, GriPage, TaxPage, XrayPage, ImportWizard, PrivacyPage, NotificationCenter (kiểu dáng). | Như trên. |
| **si-ui-5** | Rà toàn bộ: LoadState/Empty/Error đủ ở mọi trang; mobile 375 px (chụp bằng Playwright, lưu `review/ui-375/`, KHÔNG commit ảnh nặng — chỉ ghi nhận xét vào docs); độ tương phản chữ ≥ 4,5:1; focus ring; `grep` không còn `bg-white|text-red-|text-green-|bg-blue-` trong `src/*.tsx`; cập nhật `docs/ui-design-system.md` (cách dùng từng thành phần). **Full gate**: build, typecheck, lint, test web, e2e. | Gate xanh; tài liệu có; báo cáo trước/sau (số dòng, số lớp lặp). |

Ước lượng: si-ui-0..1 là nền (làm trước, leader review sớm); 2–4 có thể chia nhỏ commit theo trang.

## 6. Cách làm việc
- Làm trong **git worktree riêng**, nhánh `ui-refactor` từ `develop` mới nhất; không đẩy lên `develop`.
- Mỗi task xong: chạy `npx tsc --noEmit -p apps/web`, `npx vitest run` (trong `apps/web`), `npm run lint`; gửi **REVIEW-REQ** cho `phil-si-leader@smart-invest` kèm SHA + kết quả 3 lệnh trên. Leader review rồi merge vào `develop`.
- Chỉ si-ui-5 mới cần e2e + build đầy đủ (giữ tốc độ).
- Vướng quyết định thiết kế (màu nhấn, độ rộng nội dung, tên nhóm) → `BLOCKED`/`QUESTION` ngắn gọn kèm đề xuất; không chờ vô hạn — chọn phương án an toàn và ghi vào docs.
- Chụp ảnh màn hình/phát hiện lỗi UI ngoài phạm vi (API sai, dữ liệu sai) → `INFO` cho leader, không tự sửa API.

## 7. Phần leader làm song song (không đụng `apps/web/src` đang refactor)
- Review + merge từng task; chạy gate trước khi merge.
- API đổi mật khẩu (`POST /api/me/password`) + test; chừa chỗ UI cho si-ui-4 (PrivacyPage/tài khoản) — worker chỉ nối giao diện khi leader báo API xong.
- Tài liệu triển khai/TLS/giám sát (`docs/trien-khai.md`).
