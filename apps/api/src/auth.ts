import type { FastifyInstance, FastifyRequest } from "fastify";
import { sql } from "drizzle-orm";
import { timingSafeEqual, scryptSync, randomBytes, createHmac } from "node:crypto";
import type { LoginRequest, LoginResponse } from "@smart-invest/shared";
import type { Db } from "./db/repo.js";
import { usernameFingerprint, writeAudit } from "./audit.js";

// ── B3-N16 — Backend Auth/User MVP ───────────────────────────
// Password hash: node:crypto scryptSync (KHÔNG bcrypt dep) — format
//   scrypt$<saltHex>$<hashHex>
// Token: HMAC-SHA256(APP_TOKEN_SECRET, `${userId}.${expiryMs}`) — format
//   `${userId}.${expiryMs}.${hmacHex}` — expiry 7 ngày.
// Middleware bảo vệ mọi route /api TRỪ /api/health + /api/auth/login.
// AUTH_DISABLED=1 → bỏ qua middleware (dev cũ không token vẫn chạy; prod
// phải unset — ghi README + .env.example).

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 ngày
const SCRYPT_KEYLEN = 64;

/** Hash password → `scrypt$<saltHex>$<hashHex>` */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, SCRYPT_KEYLEN).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

/** Verify password so với hash format scrypt$ — timing-safe */
export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, saltHex, hashHex] = parts;
  try {
    const computed = scryptSync(password, saltHex, SCRYPT_KEYLEN);
    const stored = Buffer.from(hashHex, "hex");
    if (stored.length !== computed.length) return false;
    return timingSafeEqual(computed, stored);
  } catch {
    return false;
  }
}

function tokenSecret(): string {
  const secret = process.env.APP_TOKEN_SECRET;
  if (!secret || secret.length < 8) {
    throw new Error(
      "APP_TOKEN_SECRET chưa đặt (≥8 ký tự) — xem .env.example (B3-N16)",
    );
  }
  return secret;
}

/** Sign token HMAC-SHA256 — `${userId}.${expiryMs}.${hmacHex}` */
export function signToken(userId: string): string {
  const expiryMs = Date.now() + TOKEN_TTL_MS;
  const hmac = createHmac("sha256", tokenSecret())
    .update(`${userId}.${expiryMs}`)
    .digest("hex");
  return `${userId}.${expiryMs}.${hmac}`;
}

/** Verify token — sai format/expiry/HMAC → null */
export function verifyToken(token: string): { userId: string } | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [userId, expiryStr, hmacHex] = parts;
  const expiryMs = Number(expiryStr);
  if (!Number.isFinite(expiryMs) || expiryMs < Date.now()) return null;
  try {
    const expected = createHmac("sha256", tokenSecret())
      .update(`${userId}.${expiryMs}`)
      .digest("hex");
    const a = Buffer.from(hmacHex, "hex");
    const b = Buffer.from(expected, "hex");
    if (a.length !== b.length) return null;
    if (!timingSafeEqual(a, b)) return null;
    return { userId };
  } catch {
    return null;
  }
}

// ── Routes + middleware ──────────────────────────────────────

const PUBLIC_PATHS = new Set(["/api/health", "/api/auth/login"]);

function isProtectedPath(url: string): boolean {
  if (!url.startsWith("/api")) return false;
  return !PUBLIC_PATHS.has(url);
}

/**
 * Middleware bảo vệ: onRequest trước mọi route — Bearer token hợp lệ mới qua.
 * AUTH_DISABLED=1 → bỏ qua (dev fallback; prod phải unset).
 */
export function requireAuth(request: FastifyRequest): { userId: string } | null {
  const header = request.headers.authorization ?? "";
  const match = /^Bearer\s+(.+)$/.exec(header);
  if (!match) return null;
  return verifyToken(match[1]);
}

export function registerAuth(app: FastifyInstance, db: Db): void {
  // Middleware bảo vệ mọi /api (trừ public paths) — đăng ký onRequest toàn cục.
  app.addHook("onRequest", async (request, reply) => {
    const url = request.url.split("?")[0];
    if (!isProtectedPath(url)) return;
    if (process.env.AUTH_DISABLED === "1") return; // dev fallback
    const auth = requireAuth(request);
    if (!auth) {
      return reply.status(401).send({ error: "Chưa xác thực — cần Bearer token (POST /api/auth/login)" });
    }
    // A7: tài khoản đã bị xoá → token cũ (HMAC còn hạn) bị từ chối
    try {
      const alive = await db.execute(sql`SELECT 1 FROM app_user WHERE id = ${auth.userId}`);
      if (alive.rows.length === 0) {
        return reply.status(401).send({ error: "Tài khoản không còn tồn tại — đăng nhập lại" });
      }
    } catch {
      return reply.status(401).send({ error: "Token không hợp lệ" });
    }
    // userId từ token — gắn vào request cho route dùng (Phase sau)
    (request as FastifyRequest & { authUserId?: string }).authUserId = auth.userId;
  });

  // POST /api/auth/login — rate limit riêng 10/phút (register global 100/phút)
  app.post("/api/auth/login", {
    config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
  }, async (request, reply) => {
    const body = request.body as Partial<LoginRequest> | null;
    if (!body?.username || !body?.password) {
      return reply.status(400).send({ error: "Thiếu username/password" });
    }
    try {
      const result = await db.execute(
        sql`SELECT id, username, password_hash FROM app_user WHERE username = ${body.username}`,
      );
      const user = result.rows[0] as { id: string; username: string; password_hash: string } | undefined;
      if (!user || !verifyPassword(body.password, user.password_hash)) {
        // A7: ghi nhật ký thất bại — KHÔNG lưu username/mật khẩu nguyên văn (chỉ HMAC rút gọn + độ dài)
        try {
          await writeAudit(db, {
            userId: user?.id ?? null,
            action: "POST /api/auth/login",
            entity: "session",
            summary: user
              ? { result: "failure", reason: "bad_password" }
              : { result: "failure", reason: "unknown_user", usernameLen: String(body.username).length, usernameHmac: usernameFingerprint(String(body.username)) },
          });
        } catch (e) {
          request.log.warn({ err: e instanceof Error ? e.message : String(e) }, "audit login failure write failed");
        }
        return reply.status(401).send({ error: "Sai username hoặc password" });
      }
      try {
        await writeAudit(db, { userId: user.id, action: "POST /api/auth/login", entity: "session", summary: { result: "success" } });
      } catch (e) {
        request.log.warn({ err: e instanceof Error ? e.message : String(e) }, "audit login write failed");
      }
      const res: LoginResponse = { token: signToken(user.id), userId: user.id };
      return reply.send(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      request.log.error({ err: msg }, "auth/login failed");
      return reply.status(500).send({ error: msg });
    }
  });
}
