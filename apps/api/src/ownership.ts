/**
 * si-P0-idor (03/12) — phân quyền theo CHỦ SỞ HỮU cho mọi route dữ liệu người dùng.
 *
 * Sự cố: route nhận userId từ query/body và route :id không kiểm chủ sở hữu → token của
 * user B đọc được và XOÁ được dữ liệu của user A (đã chứng minh trên app thật).
 *
 * Quy tắc:
 *  - Có token (authUserId do middleware auth gắn): token là nguồn sự thật. userId gửi kèm
 *    (query/body) mà KHÁC token → 403. Không gửi → dùng token.
 *  - Không có token (chỉ khi AUTH_DISABLED=1 — chế độ dev/test cũ): giữ hành vi cũ, dùng
 *    userId gửi kèm (bắt buộc, uuid).
 *  - Tài nguyên theo :id (nhóm / khoản / giao dịch) không thuộc user → 404 (không lộ tồn tại).
 */
import type { FastifyRequest } from "fastify";
import { sql } from "drizzle-orm";
import type { Db } from "./db/repo.js";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function authUserIdOf(request: FastifyRequest): string | undefined {
  return (request as FastifyRequest & { authUserId?: string }).authUserId;
}

export type ResolvedUser =
  | { ok: true; userId: string }
  | { ok: false; status: 400 | 403; error: string };

/** userId hiệu lực của request. claimed = userId client gửi (query/body), có thể thiếu. */
export function resolveUser(request: FastifyRequest, claimed?: unknown): ResolvedUser {
  const auth = authUserIdOf(request);
  const claimedStr = typeof claimed === "string" && claimed.length > 0 ? claimed : undefined;
  if (auth) {
    if (claimedStr !== undefined && claimedStr.toLowerCase() !== auth.toLowerCase()) {
      return { ok: false, status: 403, error: "Không có quyền với dữ liệu của người dùng khác" };
    }
    return { ok: true, userId: auth };
  }
  if (!claimedStr || !UUID_RE.test(claimedStr)) {
    return { ok: false, status: 400, error: "userId bắt buộc (uuid hợp lệ)" };
  }
  return { ok: true, userId: claimedStr };
}

async function owns(db: Db, query: ReturnType<typeof sql>): Promise<boolean> {
  const r = await db.execute(query);
  return r.rows.length > 0;
}

/**
 * Kiểm chủ sở hữu tài nguyên theo id. Không có token (AUTH_DISABLED) → bỏ qua kiểm (hành vi cũ).
 * Trả true khi được phép thao tác.
 */
export async function canAccessGroup(db: Db, request: FastifyRequest, groupId: number): Promise<boolean> {
  const auth = authUserIdOf(request);
  if (!auth) return true;
  return owns(db, sql`SELECT 1 FROM asset_group WHERE id = ${groupId} AND user_id = ${auth}`);
}

export async function canAccessItem(db: Db, request: FastifyRequest, itemId: number): Promise<boolean> {
  const auth = authUserIdOf(request);
  if (!auth) return true;
  return owns(
    db,
    sql`SELECT 1 FROM asset_item ai JOIN asset_group ag ON ag.id = ai.group_id
        WHERE ai.id = ${itemId} AND ag.user_id = ${auth}`,
  );
}

export async function canAccessTransaction(db: Db, request: FastifyRequest, txId: number): Promise<boolean> {
  const auth = authUserIdOf(request);
  if (!auth) return true;
  return owns(
    db,
    sql`SELECT 1 FROM "transaction" t JOIN asset_item ai ON ai.id = t.item_id
        JOIN asset_group ag ON ag.id = ai.group_id
        WHERE t.id = ${txId} AND ag.user_id = ${auth}`,
  );
}
