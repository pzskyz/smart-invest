/**
 * A7 — Dữ liệu của TÔI (quyền riêng tư, plan mục 8).
 *
 *   GET    /api/me/audit?limit&cursor  nhật ký thao tác CỦA CHÍNH user (mới → cũ, phân trang theo id)
 *   GET    /api/me/export              1 file JSON toàn bộ dữ liệu của user (không password_hash)
 *   DELETE /api/me                     xoá tài khoản + toàn bộ dữ liệu (gõ lại mật khẩu; 1 transaction)
 *
 * Scope theo token — KHÔNG nhận userId từ query/body.
 */

import type { FastifyInstance, FastifyRequest } from "fastify";
import { and, asc, desc, eq, inArray, lt } from "drizzle-orm";
import { z } from "zod";
import { PASSWORD_MAX, PASSWORD_MIN, hashPassword, verifyPassword } from "../auth.js";
import {
  appUser,
  assetClass,
  assetGroup,
  assetItem,
  auditLog,
  watchlistItem,
  investorProfile,
  investorProfileHistory,
  transaction,
} from "../db/schema.js";
import type { Db } from "../db/repo.js";

export const EXPORT_SCHEMA_VERSION = 1;
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

const AuditQuery = z.object({
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).optional(),
  cursor: z.coerce.number().int().positive().optional(),
});
const DeleteBody = z.object({ password: z.string().min(1).max(200) }).strict();

function authUserId(request: FastifyRequest): string | null {
  return (request as FastifyRequest & { authUserId?: string }).authUserId ?? null;
}

/**
 * Tài khoản admin = username trùng ADMIN_USERNAME (tài khoản seed). Hệ thống chưa có cột role; nếu env chưa đặt
 * thì coi tài khoản tạo sớm nhất là admin. Admin KHÔNG được tự xoá (để không khoá ngoài hệ thống).
 */
async function isProtectedAdmin(db: Db, user: { id: string; username: string }): Promise<boolean> {
  const envName = process.env.ADMIN_USERNAME?.trim();
  if (envName) return user.username === envName;
  const [first] = await db.select({ id: appUser.id }).from(appUser).orderBy(asc(appUser.createdAt), asc(appUser.id)).limit(1);
  return first?.id === user.id;
}

export function registerMeRoutes(app: FastifyInstance, db: Db): void {
  app.get("/api/me/audit", async (request, reply) => {
    const userId = authUserId(request);
    if (!userId) return reply.status(401).send({ error: "Cần đăng nhập (Bearer token)" });
    const q = AuditQuery.safeParse(request.query);
    if (!q.success) return reply.status(400).send({ error: "Tham số không hợp lệ", issues: q.error.issues });
    const limit = q.data.limit ?? DEFAULT_LIMIT;
    const where = q.data.cursor
      ? and(eq(auditLog.userId, userId), lt(auditLog.id, q.data.cursor))
      : eq(auditLog.userId, userId);
    const rows = await db.select().from(auditLog).where(where).orderBy(desc(auditLog.id)).limit(limit + 1);
    const page = rows.slice(0, limit);
    return {
      items: page.map((r) => ({
        id: r.id,
        at: r.at.toISOString(),
        action: r.action,
        entity: r.entity,
        entityId: r.entityId,
        summary: r.summary,
      })),
      nextCursor: rows.length > limit ? page[page.length - 1]!.id : null,
    };
  });

  app.get("/api/me/export", async (request, reply) => {
    const userId = authUserId(request);
    if (!userId) return reply.status(401).send({ error: "Cần đăng nhập (Bearer token)" });
    const [user] = await db
      .select({ id: appUser.id, username: appUser.username, createdAt: appUser.createdAt })
      .from(appUser)
      .where(eq(appUser.id, userId));
    if (!user) return reply.status(401).send({ error: "Tài khoản không còn tồn tại" });

    const groups = await db.select().from(assetGroup).where(eq(assetGroup.userId, userId)).orderBy(asc(assetGroup.id));
    const groupIds = groups.map((g) => g.id);
    const items = groupIds.length
      ? await db
          .select({ item: assetItem, classCode: assetClass.code })
          .from(assetItem)
          .innerJoin(assetClass, eq(assetClass.id, assetItem.classId))
          .where(inArray(assetItem.groupId, groupIds))
          .orderBy(asc(assetItem.id))
      : [];
    const itemIds = items.map((i) => i.item.id);
    const txs = itemIds.length
      ? await db.select().from(transaction).where(inArray(transaction.itemId, itemIds)).orderBy(asc(transaction.id))
      : [];
    const [profile] = await db.select().from(investorProfile).where(eq(investorProfile.userId, userId));
    const watch = await db.select().from(watchlistItem).where(eq(watchlistItem.userId, userId)).orderBy(asc(watchlistItem.symbol));
    const history = await db
      .select()
      .from(investorProfileHistory)
      .where(eq(investorProfileHistory.userId, userId))
      .orderBy(asc(investorProfileHistory.id));
    const audit = await db.select().from(auditLog).where(eq(auditLog.userId, userId)).orderBy(asc(auditLog.id));

    const exportedAt = new Date();
    const body = {
      schemaVersion: EXPORT_SCHEMA_VERSION,
      exportedAt: exportedAt.toISOString(),
      user: { id: user.id, username: user.username, createdAt: user.createdAt.toISOString() },
      assetGroups: groups.map((g) => ({
        id: g.id,
        name: g.name,
        createdAt: g.createdAt.toISOString(),
        items: items
          .filter((i) => i.item.groupId === g.id)
          .map(({ item, classCode }) => ({
            id: item.id,
            assetClassCode: classCode,
            name: item.name,
            currency: item.currency,
            unit: item.unit,
            valuationMode: item.valuationMode,
            meta: item.meta,
            createdAt: item.createdAt.toISOString(),
            transactions: txs
              .filter((t) => t.itemId === item.id)
              .map((t) => ({
                id: t.id,
                type: t.type,
                qty: t.qty,
                price: t.price,
                fee: t.fee,
                date: t.date.toISOString(),
                note: t.note,
              })),
          })),
      })),
      investorProfile: profile
        ? {
            answers: profile.answers,
            bandId: profile.bandId,
            score: profile.score,
            constraints: profile.constraints,
            griTiltEnabled: profile.griTiltEnabled,
            contextTiltEnabled: profile.contextTiltEnabled,
            createdAt: profile.createdAt.toISOString(),
            updatedAt: profile.updatedAt.toISOString(),
          }
        : null,
      investorProfileHistory: history.map((h) => ({
        id: h.id,
        action: h.action,
        bandId: h.bandId,
        answers: h.answers,
        changedAt: h.changedAt.toISOString(),
      })),
      watchlist: watch.map((w) => ({
        symbol: w.symbol,
        note: w.note,
        alertPct: w.alertPct,
        createdAt: w.createdAt.toISOString(),
        updatedAt: w.updatedAt.toISOString(),
      })),
      auditLog: audit.map((a) => ({
        id: a.id,
        at: a.at.toISOString(),
        action: a.action,
        entity: a.entity,
        entityId: a.entityId,
        summary: a.summary,
      })),
    };
    const day = exportedAt.toISOString().slice(0, 10);
    return reply
      .header("Content-Type", "application/json; charset=utf-8")
      .header("Content-Disposition", `attachment; filename="smart-invest-export-${day}.json"`)
      .header("Cache-Control", "no-store")
      .send(JSON.stringify(body, null, 2));
  });

  // Đổi mật khẩu: cần mật khẩu hiện tại (403 nếu sai — 401 sẽ làm client tự đăng xuất). Token là HMAC không trạng thái
  // nên token đã cấp vẫn hợp lệ tới hết hạn (≤7 ngày) — giới hạn đã biết, ghi trong docs/trien-khai.md.
  app.post("/api/me/password", { config: { rateLimit: { max: 5, timeWindow: "1 minute" } } }, async (request, reply) => {
    const userId = authUserId(request);
    if (!userId) return reply.status(401).send({ error: "Cần đăng nhập (Bearer token)" });
    const b = z
      .object({ currentPassword: z.string().min(1), newPassword: z.string().min(PASSWORD_MIN).max(PASSWORD_MAX) })
      .strict()
      .safeParse(request.body);
    if (!b.success) return reply.status(400).send({ error: `Cần {currentPassword, newPassword}; mật khẩu mới ${PASSWORD_MIN}–${PASSWORD_MAX} ký tự` });
    const [user] = await db.select().from(appUser).where(eq(appUser.id, userId));
    if (!user) return reply.status(401).send({ error: "Tài khoản không còn tồn tại" });
    if (!verifyPassword(b.data.currentPassword, user.passwordHash)) {
      return reply.status(403).send({ error: "Mật khẩu hiện tại không đúng" });
    }
    if (b.data.currentPassword === b.data.newPassword) {
      return reply.status(400).send({ error: "Mật khẩu mới phải khác mật khẩu hiện tại" });
    }
    await db.update(appUser).set({ passwordHash: hashPassword(b.data.newPassword) }).where(eq(appUser.id, userId));
    return { changed: true };
  });

  app.delete("/api/me", async (request, reply) => {
    const userId = authUserId(request);
    if (!userId) return reply.status(401).send({ error: "Cần đăng nhập (Bearer token)" });
    const b = DeleteBody.safeParse(request.body);
    if (!b.success) return reply.status(400).send({ error: "Cần gửi {password} để xác nhận xoá tài khoản" });
    const [user] = await db.select().from(appUser).where(eq(appUser.id, userId));
    if (!user) return reply.status(401).send({ error: "Tài khoản không còn tồn tại" });
    // 403 (không phải 401): 401 làm client tự đăng xuất; sai mật khẩu chỉ là xác nhận thất bại
    if (!verifyPassword(b.data.password, user.passwordHash)) {
      return reply.status(403).send({ error: "Mật khẩu xác nhận không đúng" });
    }
    if (await isProtectedAdmin(db, user)) {
      return reply.status(409).send({
        error: "Không thể xoá tài khoản quản trị: đây là tài khoản quản trị duy nhất — xoá sẽ khoá bạn ngoài hệ thống.",
        reason: "Đây là tài khoản quản trị duy nhất — xoá sẽ khoá bạn ngoài hệ thống.",
      });
    }
    // 1 transaction: nhóm tài sản (asset_group chưa có FK tới app_user → xoá tay; cascade tới khoản + giao dịch),
    // rồi app_user (cascade: hồ sơ, lịch sử hồ sơ, nhật ký).
    await db.transaction(async (tx) => {
      await tx.delete(assetGroup).where(eq(assetGroup.userId, userId));
      await tx.delete(appUser).where(eq(appUser.id, userId));
    });
    return { deleted: true };
  });
}
