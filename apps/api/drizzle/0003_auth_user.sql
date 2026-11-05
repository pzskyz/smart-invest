-- 0003: Bảng app_user cho Auth MVP (B3-N16) — username/password scrypt.
--  Hash format: scrypt$<saltHex>$<hashHex> (node:crypto scryptSync 64 bytes).
--  IF NOT EXISTS để idempotent.
--  Seed admin KHÔNG nằm ở đây (migration không đọc env) — dùng
--  scripts/seed-admin.ts (chạy tay 1 lần, ghi bước trong README).

CREATE TABLE IF NOT EXISTS "app_user" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "username" text NOT NULL UNIQUE,
  "password_hash" text NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
