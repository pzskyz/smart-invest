/**
 * A7 — Nhật ký thao tác (audit log).
 *
 * Hook onSend cho mọi route GHI (POST/PUT/PATCH/DELETE) thành công (status < 400) của user đã đăng nhập:
 * 1 dòng/lần ghi vào audit_log. Dùng onSend (không phải onResponse) để dòng nhật ký được ghi XONG trước khi
 * client nhận phản hồi — ai gọi API xong là thấy dòng của mình, không có cuộc đua.
 *
 * Quyền riêng tư: summary CHỈ chứa TÊN trường đã gửi (không giá trị), không bao giờ mật khẩu/token.
 * Lỗi ghi nhật ký không làm hỏng request (chỉ log cảnh báo).
 */

import type { FastifyInstance, FastifyRequest } from "fastify";
import { createHmac } from "node:crypto";
import { auditLog } from "./db/schema.js";
import type { Db } from "./db/repo.js";

/** Route GHI cần audit: mẫu route Fastify → tên thực thể. */
export const AUDITED_ROUTES: Record<string, string> = {
  "POST /api/asset-groups": "asset_group",
  "POST /api/asset-groups/ensure": "asset_group",
  "DELETE /api/asset-groups/:id": "asset_group",
  "POST /api/asset-items": "asset_item",
  "POST /api/asset-items/quick": "asset_item",
  "PATCH /api/asset-items/:id": "asset_item",
  "DELETE /api/asset-items/:id": "asset_item",
  "POST /api/asset-items/:id/transactions": "transaction",
  "PATCH /api/transactions/:id": "transaction",
  "DELETE /api/transactions/:id": "transaction",
  "POST /api/price-snapshots": "price_snapshot",
  "POST /api/portfolio/refresh-prices": "price_snapshot",
  "POST /api/import/commit": "import",
  "PUT /api/investor-profile": "investor_profile",
  "DELETE /api/investor-profile": "investor_profile",
  "POST /api/me/password": "account",
  "PUT /api/watchlist/:symbol": "watchlist",
  "DELETE /api/watchlist/:symbol": "watchlist",
};

/** POST chỉ TÍNH TOÁN (không ghi dữ liệu của user) — không audit. Route ghi mới phải vào 1 trong 2 danh sách (test chặn). */
export const NON_WRITE_ROUTES = new Set([
  "POST /api/goal-plan/run",
  "POST /api/import/preview",
  "POST /api/weekly-digest",
  "POST /api/backtest/run",
  // Xác thực/xoá tài khoản tự xử lý (login ghi nhật ký riêng; xoá tài khoản xoá luôn nhật ký)
  "POST /api/auth/login",
  "POST /api/auth/register",
  "DELETE /api/me",
]);

const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
/** Trường tên chứa các từ này không bao giờ được liệt kê (phòng thủ thêm). */
const SENSITIVE_KEY = /pass|token|secret|auth/i;

export interface AuditEntry {
  userId: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  summary?: Record<string, unknown>;
}

export async function writeAudit(db: Db, entry: AuditEntry): Promise<void> {
  await db.insert(auditLog).values({
    userId: entry.userId,
    action: entry.action,
    entity: entry.entity,
    entityId: entry.entityId ?? null,
    summary: entry.summary ?? {},
  });
}

/** HMAC rút gọn của username (đăng nhập thất bại) — không lưu username nguyên văn. */
export function usernameFingerprint(username: string): string {
  const secret = process.env.APP_TOKEN_SECRET ?? "";
  return createHmac("sha256", secret).update(username).digest("hex").slice(0, 12);
}

function authUserId(request: FastifyRequest): string | null {
  return (request as FastifyRequest & { authUserId?: string }).authUserId ?? null;
}

function bodyFieldNames(body: unknown): string[] {
  if (!body || typeof body !== "object" || Array.isArray(body)) return [];
  return Object.keys(body as Record<string, unknown>).filter((k) => !SENSITIVE_KEY.test(k)).sort();
}

function idFromPayload(payload: unknown): string | null {
  if (typeof payload !== "string") return null;
  try {
    const o = JSON.parse(payload) as { id?: unknown };
    if (typeof o.id === "number" || typeof o.id === "string") return String(o.id);
  } catch {
    /* không phải JSON */
  }
  return null;
}

export function registerAudit(app: FastifyInstance, db: Db): void {
  app.addHook("onSend", async (request, reply, payload) => {
    try {
      if (!WRITE_METHODS.has(request.method)) return payload;
      if (reply.statusCode >= 400) return payload;
      const userId = authUserId(request);
      if (!userId) return payload; // chưa xác thực (AUTH_DISABLED dev) → không có chủ thể
      const pattern = request.routeOptions?.url ?? request.url.split("?")[0];
      const key = `${request.method} ${pattern}`;
      const entity = AUDITED_ROUTES[key];
      if (!entity) return payload;
      const params = request.params as { id?: string | number } | undefined;
      // POST tạo mới → id bản ghi vừa tạo (từ phản hồi); PATCH/DELETE → id trong đường dẫn.
      // POST lồng (…/:id/transactions): :id là bản ghi CHA → ghi vào summary.parentId.
      const created = request.method === "POST" ? idFromPayload(payload) : null;
      const entityId = created ?? (params?.id !== undefined ? String(params.id) : null);
      const summary: Record<string, unknown> = { status: reply.statusCode };
      if (created && params?.id !== undefined) summary.parentId = String(params.id);
      const fields = bodyFieldNames(request.body);
      if (fields.length > 0) summary.fields = fields;
      // Loại giao dịch (buy/sell/revaluation…) là giá trị liệt kê, không nhạy cảm — để phân biệt "định giá lại"
      if (entity === "transaction") {
        const t = (request.body as { type?: unknown } | undefined)?.type;
        if (typeof t === "string" && /^[a-z_]{1,20}$/.test(t)) summary.type = t;
      }
      await writeAudit(db, { userId, action: key, entity, entityId, summary });
    } catch (err) {
      request.log.warn({ err: err instanceof Error ? err.message : String(err) }, "audit write failed");
    }
    return payload;
  });
}
