/**
 * B3-N16 — Seed admin + gán data cũ cho admin (chạy tay 1 LẦN sau migrate).
 *
 * Đọc env (KHÔNG hardcode credential — .env gitignored):
 *   ADMIN_USERNAME, ADMIN_PASSWORD — bắt buộc
 *   DATABASE_URL                   — optional (default si_dev)
 *   OLD_USER_ID                    — optional; CÓ MỚI gán asset_group cũ
 *                                    (B3-N34 footgun fix: KHÔNG còn default
 *                                    hardcode UUID cũ — trước đây chạy thiếu
 *                                    env vẫn gán data của user cũ cho admin)
 *
 * Chạy: ADMIN_USERNAME=... ADMIN_PASSWORD=... npx tsx scripts/seed-admin.ts
 *
 * Lõi logic nằm ở apps/api/src/seed-admin-core.ts (typecheck/test cùng
 * workspace API — B3-N34); file này chỉ là CLI mỏng.
 */

import { pathToFileURL } from "node:url";
import { isAbsolute, resolve } from "node:path";
import { Client } from "pg";
import { seedAdmin } from "../apps/api/src/seed-admin-core.js";

const DEFAULT_DATABASE_URL = "postgresql://si:si_local_dev@127.0.0.1:5533/si_dev";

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

  const client = new Client({
    connectionString: process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL,
  });
  await client.connect();

  try {
    const result = await seedAdmin(client, {
      username,
      password,
      oldUserId: process.env.OLD_USER_ID,
    });
    console.log(
      result.assignedGroups === null
        ? "Xong (không gán nhóm — thiếu OLD_USER_ID). Đăng nhập bằng POST /api/auth/login."
        : "Xong. Đăng nhập bằng POST /api/auth/login.",
    );
  } finally {
    await client.end();
  }
}

// Chỉ auto-run khi chạy trực tiếp bằng tsx/node (import trong test không chạy)
const scriptPath = process.argv[1]
  ? isAbsolute(process.argv[1])
    ? process.argv[1]
    : resolve(process.argv[1])
  : "";
if (import.meta.url === pathToFileURL(scriptPath).href) {
  main().catch((err) => {
    console.error("LỖI:", err);
    process.exit(1);
  });
}
