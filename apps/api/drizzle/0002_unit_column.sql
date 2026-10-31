-- 0002: Thêm cột unit cho asset_item (fix lệch schema↔migration pre-existing)
--  schema.ts đã khai báo unit từ 650f8e5 nhưng 0000/0001 không tạo cột →
--  DB fresh (si_test/si_smoke) thiếu cột, mọi query asset_item fail.
--  IF NOT EXISTS để idempotent với si_dev đã ALTER tay trước đó.

ALTER TABLE "asset_item" ADD COLUMN IF NOT EXISTS "unit" text;
