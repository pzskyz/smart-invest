# @smart-invest/api

Backend Fastify — Module A CRUD + backtest/GRI API + Auth (B3-N16).

## Auth (B3-N16) — username/password + HMAC token

- `POST /api/auth/login` `{username, password}` → `{token, userId}` — token
  HMAC-SHA256 (APP_TOKEN_SECRET), hết hạn 7 ngày. Mọi route `/api` khác
  (trừ `/api/health` + `/api/auth/login`) cần header `Authorization: Bearer <token>`.
- Password hash: node:crypto scryptSync — format `scrypt$<salt>$<hash>` (không bcrypt dep).
- Env `AUTH_DISABLED=1` → bỏ qua middleware (CHỈ dev — prod phải unset).
- Env `APP_ORIGIN` thu CORS (default `http://127.0.0.1:5173`).
- Rate limit: 100/phút mỗi IP; login riêng 10/phút (`@fastify/rate-limit`).

### Bật auth lần đầu (sếp/BA chạy tay — credential KHÔNG commit):

```bash
# 1. Migrate (tạo bảng app_user — data cũ giữ nguyên):
cd apps/api && npx drizzle-kit migrate

# 2. Seed admin + gán data cũ (asset_group user_id 65804a08…) cho admin:
ADMIN_USERNAME=<admin> ADMIN_PASSWORD=<mật-khẩu> npx tsx scripts/seed-admin.ts

# 3. Set APP_TOKEN_SECRET (và APP_ORIGIN nếu khác mặc định) rồi chạy server:
APP_TOKEN_SECRET=$(openssl rand -hex 32) npm run dev
```

Chi tiết env: `.env.example`. KHÔNG commit credential — `.env` gitignored.
