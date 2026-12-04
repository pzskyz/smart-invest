#!/bin/sh
# Khởi động API: migrate DB → (tuỳ chọn) seed admin → chạy server.
set -eu
cd /app/apps/api
echo "[entrypoint] migrate DB…"
npx drizzle-kit migrate
cd /app
if [ -n "${ADMIN_USERNAME:-}" ] && [ -n "${ADMIN_PASSWORD:-}" ]; then
  echo "[entrypoint] seed admin (idempotent — giữ nguyên mật khẩu nếu đã tồn tại)…"
  npx tsx scripts/seed-admin.ts || echo "[entrypoint] WARN: seed admin lỗi (bỏ qua)"
fi
echo "[entrypoint] start API :${PORT}"
exec "$@"
