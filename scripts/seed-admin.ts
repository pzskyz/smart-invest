/**
 * B3-N16 — Seed admin + gán data cũ cho admin (chạy tay 1 LẦN sau migrate).
 *
 * Đọc env (KHÔNG hardcode credential — .env gitignored):
 *   ADMIN_USERNAME, ADMIN_PASSWORD — bắt buộc
 *   DATABASE_URL                   — optional (default si_dev)
 *   OLD_USER_ID                    — optional (default 65804a08-… là user_id
 *                                    data cũ đang có trong asset_group)
 *
 * Chạy: npx tsx scripts/seed-admin.ts
 *
 * Idempotent: INSERT ON CONFLICT (username) DO NOTHING; UPDATE chỉ gán group
 * chưa thuộc user nào khác (WHERE user_id = OLD_USER_ID).
 */

import { randomBytes, scryptSync } from "node:crypto";
import { Client } from "pg";

const DEFAULT_DATABASE_URL = "postgresql://si:si_local_dev@127.0.0.1:5533/si_dev";
const DEFAULT_OLD_USER_ID = "65804a08-9165-4d0a-a64a-920e1570493a";

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

async function main(): Promise<void> {
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;
  if (!username || !password) {
    console.error(
      "THIẾU ADMIN_USERNAME / ADMIN_PASSWORD — set env trước khi chạy:\n" +
        "  ADMIN_USERNAME=admin ADMIN_PASSWORD=*** npx tsx scripts/seed-admin.ts\n" +
        "(KHÔNG commit credential vào repo — dùng .env không commit hoặc inline tạm)",
    );
    process.exit(1);
  }

  const oldUserId = process.env.OLD_USER_ID ?? DEFAULT_OLD_USER_ID;
  const client = new Client({
    connectionString: process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL,
  });
  await client.connect();

  try {
    // 1. Tạo admin (idempotent — username UNIQUE, đã có → bỏ qua)
    const passwordHash = hashPassword(password);
    const insertRes = await client.query(
      `INSERT INTO app_user (username, password_hash)
       VALUES ($1, $2)
       ON CONFLICT (username) DO NOTHING
       RETURNING id`,
      [username, passwordHash],
    );
    const created = insertRes.rows.length > 0;
    const adminId =
      (insertRes.rows[0] as { id: string } | undefined)?.id ??
      (
        await client.query(`SELECT id FROM app_user WHERE username = $1`, [username])
      ).rows[0]!.id as string;

    console.log(
      created
        ? `Đã tạo admin "${username}" (${adminId})`
        : `Admin "${username}" đã tồn tại (${adminId}) — giữ nguyên password cũ`,
    );

    // 2. Gán data cũ (asset_group user_id = OLD_USER_ID) cho admin
    const updateRes = await client.query(
      `UPDATE asset_group SET user_id = $1 WHERE user_id = $2`,
      [adminId, oldUserId],
    );
    console.log(
      `Đã gán ${updateRes.rowCount} asset_group cũ (user_id ${oldUserId.slice(0, 8)}…) cho admin`,
    );
    console.log("Xong. Đăng nhập bằng POST /api/auth/login.");
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("LỖI:", err);
  process.exit(1);
});
