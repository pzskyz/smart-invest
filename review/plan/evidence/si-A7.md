# si-A7 — Nhật ký thao tác + Xuất / Xoá dữ liệu của TÔI

Nhánh feat/a7-audit-export (từ develop 2085ade). Không push.

## Làm gì
- 0. Nit K1b (commit 5ae3087): tiền gửi worstYear = null, UI "—" + chú thích.
- 1. Migration 0005_audit_log (journal when = 1798233600003 > max trước đó); user_id FK cascade; summary jsonb.
- 2. Hook onSend ghi 1 dòng/lần ghi thành công (<400) cho 13 route ghi; login thành công/thất bại ghi trong auth.ts. Thất bại: bad_password (user_id), unknown_user (user_id NULL, chỉ usernameLen + HMAC 12 hex, không username nguyên văn). summary chỉ TÊN trường (+ type giao dịch, vd revaluation), không giá trị/mật khẩu/token.
- 3. GET /api/me/audit?limit&cursor (≤200, mặc định 50, theo token). UI #/privacy "Dữ liệu của TÔI" (bảng 50 dòng + "Xem thêm"), nav "Dữ liệu".
- 4. GET /api/me/export: file JSON (Content-Disposition), schemaVersion=1, exportedAt, không password_hash; CORS expose Content-Disposition.
- 5. DELETE /api/me {password}: sai → 403; admin (ADMIN_USERNAME, else user tạo sớm nhất) → 409 + reason; 1 db.transaction (asset_group xoá tay vì không có FK tới app_user). Token cũ: onRequest kiểm user còn tồn tại → 401. UI 2 bước (mở khung → tick + gõ lại mật khẩu).

## Gate
typecheck OK; lint OK; build OK; test: backtest 223, shared 8, api 184 (audit.test.ts 11), web 136. Migration áp lên si_dev thành công (6 migration, audit_log 0 dòng).
Mutation (7 đột biến đều làm test đỏ, trừ "ghi cả GET" xem Giới hạn): audit cả 4xx, thiếu route trong AUDITED, token user đã xoá vẫn qua, export lọt user khác, xoá không kiểm admin, summary lưu giá trị.

## Smoke 5173 (user TẠM smoke-a7-tmp, không phải admin) — scripts smoke-a7.py
Thao tác (nhóm, khoản nhanh, revaluation, PATCH, 1 POST 400) → #/privacy hiện đúng 5 dòng (DB 5; 400 không ghi) → tải export thật (schemaVersion 1, 1 nhóm/1 khoản/2 giao dịch/5 audit, không password_hash, không dữ liệu admin) → xoá: nút khoá ban đầu, sai mật khẩu → "Mật khẩu xác nhận không đúng" (user còn), đúng → về màn đăng nhập; DB user/nhóm/audit = 0; token cũ 401; đăng nhập lại 401.
Admin: chỉ xem nhật ký + export (0 nhóm, không hash), không xoá. Dọn: user tạm 0, admin không nhóm mới, dòng audit smoke đã xoá. Ảnh: si-a7-privacy.png, si-a7-admin.png.

## Giới hạn / lưu ý
- Dev server 3001 (tsx watch) chưa nạp lại index.ts lúc smoke → header expose chưa có, file tải ra tên dự phòng smart-invest-export.json; test inject xác nhận header đúng khi chạy mã mới.
- Test "ghi cả GET" không bị bắt vì hook đã bỏ qua GET qua AUDITED_ROUTES (GET không có trong map) — lớp phòng thủ dư.
- Không có cột role: admin = ADMIN_USERNAME / user đầu tiên.
- moduleA (asset-groups, import…) nhận userId từ body/query thay vì token — lỗ hổng kiểu IDOR có sẵn, ngoài phạm vi A7, đề nghị task riêng.
