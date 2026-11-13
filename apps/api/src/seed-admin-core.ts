/**
 * B3-N34 — lõi seed-admin tách khỏi CLI (scripts/seed-admin.ts chỉ còn env +
 * connect + gọi hàm này) để nằm trong scope typecheck/test của apps/api.
 *
 * B3-N16 — Seed admin + gán data cũ cho admin (chạy tay 1 LẦN sau migrate).
 * B3-N34 footgun fix: KHÔNG còn default OLD_USER_ID hardcode UUID cũ — KHÔNG
 * có env → không gán nhóm nào (admin bắt đầu trống); có → cảnh báo khi admin
 * đích đã có sẵn nhóm (đếm trước) nhưng vẫn gán như trước.
 *
 * Idempotent: INSERT ON CONFLICT (username) DO NOTHING; UPDATE chỉ gán group
 * thuộc OLD_USER_ID.
 */

import { randomBytes, scryptSync } from "node:crypto";

/** Cấu trúc tối thiểu seedAdmin cần — pg Client thỏa, mock test cũng thỏa */
export interface SeedQueryClient {
  query(
    sql: string,
    params?: unknown[],
  ): Promise<{ rows: unknown[]; rowCount: number | null }>;
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export interface SeedAdminResult {
  adminId: string;
  created: boolean;
  /** null = không gán (không có OLD_USER_ID); số khác = số group đã gán */
  assignedGroups: number | null;
}

/** Lõi seed — tách khỏi main() để test được (client chỉ cần .query) */
export async function seedAdmin(
  client: SeedQueryClient,
  opts: { username: string; password: string; oldUserId?: string },
): Promise<SeedAdminResult> {
  const oldUserId = opts.oldUserId?.trim() || undefined;

  // 1. Tạo admin (idempotent — username UNIQUE, đã có → bỏ qua)
  const passwordHash = hashPassword(opts.password);
  const insertRes = await client.query(
    `INSERT INTO app_user (username, password_hash)
     VALUES ($1, $2)
     ON CONFLICT (username) DO NOTHING
     RETURNING id`,
    [opts.username, passwordHash],
  );
  const created = insertRes.rows.length > 0;
  const adminId =
    (insertRes.rows[0] as { id: string } | undefined)?.id ??
    ((await client.query(`SELECT id FROM app_user WHERE username = $1`, [opts.username]))
      .rows[0] as { id: string }).id;

  console.log(
    created
      ? `Đã tạo admin "${opts.username}" (${adminId})`
      : `Admin "${opts.username}" đã tồn tại (${adminId}) — giữ nguyên password cũ`,
  );

  // 2. Gán data cũ — CHỈ khi OLD_USER_ID có env (B3-N34: bỏ default hardcode)
  let assignedGroups: number | null = null;
  if (!oldUserId) {
    console.warn(
      "KHÔNG có OLD_USER_ID — bỏ qua gán asset_group cũ (admin bắt đầu trống). " +
        "Nếu cần gán data cũ: OLD_USER_ID=<uuid> ADMIN_USERNAME=... npx tsx scripts/seed-admin.ts",
    );
    return { adminId, created, assignedGroups };
  }

  // 2a. Footgun check — admin đích đã có nhóm? Đếm trước, cảnh báo, vẫn gán.
  const existingRes = await client.query(
    `SELECT COUNT(*)::int AS n FROM asset_group WHERE user_id = $1`,
    [adminId],
  );
  const existingCount = (existingRes.rows[0] as { n: number }).n;
  if (existingCount > 0) {
    console.warn(
      `admin ${opts.username} đã có ${existingCount} nhóm — gán thêm? (vẫn gán như trước — kiểm tra lại nếu không chủ ý)`,
    );
  }

  const updateRes = await client.query(
    `UPDATE asset_group SET user_id = $1 WHERE user_id = $2`,
    [adminId, oldUserId],
  );
  assignedGroups = updateRes.rowCount ?? 0;
  console.log(
    `Đã gán ${assignedGroups} asset_group cũ (user_id ${oldUserId.slice(0, 8)}…) cho admin`,
  );
  return { adminId, created, assignedGroups };
}
