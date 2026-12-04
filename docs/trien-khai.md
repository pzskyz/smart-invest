# Triển khai Smart Invest (Docker, nhiều người dùng)

Cập nhật 04/12/2026. Kiểm bằng smoke trên máy dev: dựng cả stack, health, đăng ký bằng mã mời, đăng nhập, API có dữ liệu.

## Kiến trúc
```
Trình duyệt ──► web (nginx :80, publish WEB_PORT)
                 ├─ /            → SPA (hash-route)
                 └─ /api, /health → api (:3001, mạng nội bộ — KHÔNG publish)
                                     └─► db (Postgres 16, volume pgdata)
refresh (profile "jobs", tuỳ chọn): làm mới research/data mỗi 24h → volume research-data (chung với api)
```
Trình duyệt chỉ nói chuyện với nginx; API không lộ ra ngoài.

## Chạy
```bash
cp .env.docker.example .env      # điền POSTGRES_PASSWORD, APP_TOKEN_SECRET (>=32 ký tự ngẫu nhiên), …
docker compose up -d --build     # web ở http://localhost:${WEB_PORT:-8080}
docker compose --profile jobs up -d refresh   # (tuỳ chọn) làm mới dữ liệu mỗi ngày, cần FIREANT_TOKEN
```
Khi api khởi động tự: migrate DB → seed admin (nếu đặt ADMIN_USERNAME/ADMIN_PASSWORD; idempotent) → chạy server.

## Nhiều người dùng
Dữ liệu vốn đã tách theo từng tài khoản (mọi route lọc theo user từ token, có test ma trận IDOR). Phần thiếu trước đây là **cách tạo tài khoản** — nay có đăng ký tự phục vụ:

| REGISTRATION | Hành vi |
|---|---|
| `closed` (mặc định) | Không ai tự đăng ký; admin cấp tài khoản |
| `invite` | Cần mã `SIGNUP_INVITE_CODE` (khuyên dùng khi mở cho nhóm người quen) |
| `open` | Ai cũng đăng ký được (nên kèm giới hạn ở tầng tunnel/WAF) |

- Username 3–32 ký tự (`a-z 0-9 . _ -`), mật khẩu 10–128 ký tự; giới hạn 5 lần đăng ký/giờ/IP, đăng nhập 10 lần/phút/IP.
- `TRUST_PROXY=1` (đã bật trong compose): rate-limit tính theo IP thật của từng người, không dồn chung IP của nginx.
- Mỗi người xoá tài khoản + dữ liệu (`DELETE /api/me`), xuất dữ liệu (`GET /api/me/export`).
- Dữ liệu thị trường (GRI, VN30, tin) là **dùng chung** cho mọi người dùng; chỉ tài sản/hồ sơ/danh sách theo dõi là riêng.

## Đặt sau tên miền / tunnel
Trỏ tunnel (Cloudflare Tunnel, nginx/Caddy phía trước…) tới `web:80` (cổng `WEB_PORT`). Cần TLS ở lớp ngoài; nginx trong compose chỉ HTTP. Đặt `APP_ORIGIN` = địa chỉ công khai.

## Dữ liệu & sao lưu
- `pgdata`: DB. Sao lưu: `docker compose exec db pg_dump -U si si > backup.sql` (script cũ `scripts/backup-db.sh` viết cho DB dev).
- `research-data`: khởi tạo từ ảnh chụp trong image lần đầu; sau đó do job `refresh` cập nhật. Muốn lấy lại ảnh chụp mới từ image: xoá volume này (dữ liệu được tải lại).

## Chưa làm / lưu ý
- Chưa có TLS, chưa có monitor/alert, chưa có CI build image.
- Tin nhắn Telegram GRI (`scripts/gri-alert-telegram.ts`) chưa nằm trong job `refresh`.
- Đổi mật khẩu: có API `POST /api/me/password` (cần mật khẩu hiện tại; UI sẽ nối ở bước si-ui-4 của plan refactor UI). Token là HMAC không trạng thái nên token đã cấp vẫn dùng được tới hết hạn (≤ 7 ngày) sau khi đổi mật khẩu.
- Quên mật khẩu (không còn mật khẩu hiện tại): chưa có luồng tự phục vụ; hiện chỉ xoá/tạo lại tài khoản hoặc can thiệp DB.
