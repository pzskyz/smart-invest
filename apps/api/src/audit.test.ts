// Test A7 — nhật ký thao tác + /api/me/audit + /api/me/export + DELETE /api/me.
// DB test duy nhất mỗi lượt; KHÔNG ghi research/data.
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { INVESTOR_QUESTIONS } from "@smart-invest/backtest";
import { buildApp } from "./index.js";
import { hashPassword } from "./auth.js";
import { AUDITED_ROUTES, NON_WRITE_ROUTES } from "./audit.js";
import { createDb } from "./db/repo.js";
import { uniqueTestDbName } from "./test-db.js";

const HOST = "127.0.0.1:5533";
const CREDENTIALS = "si:si_local_dev";
const TEST_DB = uniqueTestDbName();
const ADMIN_URL = `postgresql://${CREDENTIALS}@${HOST}/postgres`;
const TEST_URL = `postgresql://${CREDENTIALS}@${HOST}/${TEST_DB}`;
const SECRET = "test-secret-for-a7-audit";
const PW = "pw-a7-secret-123";

let adminPool: Pool;
let pool: Pool;
let app: Awaited<ReturnType<typeof buildApp>>;
let prevAdminEnv: string | undefined;

interface TU {
  id: string;
  username: string;
  token: string;
}
let u1: TU;
let u2: TU;
let adm: TU;

async function mkUser(username: string): Promise<TU> {
  const res = await pool.query("INSERT INTO app_user (username, password_hash) VALUES ($1,$2) RETURNING id", [username, hashPassword(PW)]);
  const id = (res.rows[0] as { id: string }).id;
  const login = await app.inject({ method: "POST", url: "/api/auth/login", payload: { username, password: PW } });
  expect(login.statusCode).toBe(200);
  return { id, username, token: (login.json() as { token: string }).token };
}

beforeAll(async () => {
  process.env.APP_TOKEN_SECRET = SECRET;
  prevAdminEnv = process.env.ADMIN_USERNAME;
  process.env.ADMIN_USERNAME = "a7-admin";
  adminPool = new Pool({ connectionString: ADMIN_URL });
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.query(`CREATE DATABASE ${TEST_DB}`);
  const created = createDb(TEST_URL);
  pool = created.pool;
  await migrate(created.db, { migrationsFolder: "./drizzle" });
  app = buildApp(created.db);
  adm = await mkUser("a7-admin");
  u1 = await mkUser("a7-u1");
  u2 = await mkUser("a7-u2");
}, 60_000);

afterAll(async () => {
  await app.close();
  await pool.end();
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.end();
  delete process.env.APP_TOKEN_SECRET;
  if (prevAdminEnv === undefined) delete process.env.ADMIN_USERNAME;
  else process.env.ADMIN_USERNAME = prevAdminEnv;
}, 30_000);

const H = (u: TU) => ({ authorization: `Bearer ${u.token}` });
const call = (u: TU, method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", url: string, payload?: unknown) =>
  app.inject({ method, url, headers: H(u), payload: payload as object | undefined });
async function auditCount(userId: string): Promise<number> {
  const r = await pool.query("SELECT count(*)::int AS n FROM audit_log WHERE user_id = $1", [userId]);
  return (r.rows[0] as { n: number }).n;
}
async function lastAudit(userId: string) {
  const r = await pool.query("SELECT * FROM audit_log WHERE user_id = $1 ORDER BY id DESC LIMIT 1", [userId]);
  return r.rows[0] as { action: string; entity: string; entity_id: string | null; summary: Record<string, unknown> };
}
function answersAt(idx: number): Record<string, string> {
  const out: Record<string, string> = {};
  for (const q of INVESTOR_QUESTIONS) out[q.id] = q.options[Math.min(idx, q.options.length - 1)]!.id;
  return out;
}

const SECRET_NAME = "Nhóm-bí-mật-ZQX";
const SSI_OK = `Ngày giao dịch,Lệnh,Mã CP,Giá,Khối lượng khớ,Phí giao dịch
01/02/2024,Khớp lệnh mua,VCB,88000,100,5000
05/02/2024,Khớp lệnh bán,VCB,92000,50,3000
10/02/2024,Cổ tức tiền,VCB,2000,,0`;

describe("audit — mỗi route GHI sinh đúng 1 dòng", () => {
  let groupId = 0;
  let itemId = 0;
  let txId = 0;

  /** Gọi 1 route ghi, kiểm status + đúng +1 dòng + action/entity; trả response. */
  async function step(method: "POST" | "PUT" | "PATCH" | "DELETE", url: string, payload: unknown, okStatus: number, action: string, entity: string) {
    const before = await auditCount(u1.id);
    const res = await call(u1, method, url, payload);
    expect(res.statusCode, `${method} ${url}: ${res.body}`).toBe(okStatus);
    expect(await auditCount(u1.id), `${action} phải sinh đúng 1 dòng`).toBe(before + 1);
    const row = await lastAudit(u1.id);
    expect(row.action).toBe(action);
    expect(row.entity).toBe(entity);
    return { res, row };
  }

  it("asset group/item/transaction, định giá lại, giá, import, hồ sơ — mỗi lần đúng 1 dòng", async () => {
    let s = await step("POST", "/api/asset-groups", { userId: u1.id, name: SECRET_NAME }, 201, "POST /api/asset-groups", "asset_group");
    groupId = (s.res.json() as { id: number }).id;
    expect(s.row.entity_id).toBe(String(groupId));
    expect(s.row.summary.fields).toEqual(["name", "userId"]);

    s = await step("POST", "/api/asset-items", { groupId, assetClassCode: "securities", name: "Khoản-bí-mật-QQQ" }, 201, "POST /api/asset-items", "asset_item");
    itemId = (s.res.json() as { id: number }).id;
    expect(s.row.entity_id).toBe(String(itemId));

    await step("POST", "/api/asset-items/quick", { groupId, assetClassCode: "gold", name: "Vàng nhanh", qty: "1", price: "1000", date: "2025-01-01" }, 201, "POST /api/asset-items/quick", "asset_item");
    await step("PATCH", `/api/asset-items/${itemId}`, { name: "Đổi tên" }, 200, "PATCH /api/asset-items/:id", "asset_item");

    s = await step("POST", `/api/asset-items/${itemId}/transactions`, { type: "buy", qty: "10", price: "5000", date: "2025-01-02" }, 201, "POST /api/asset-items/:id/transactions", "transaction");
    txId = (s.res.json() as { id: number }).id;
    expect(s.row.entity_id).toBe(String(txId));
    expect(s.row.summary.type).toBe("buy");

    // định giá lại = giao dịch revaluation — phân biệt được qua summary.type
    s = await step("POST", `/api/asset-items/${itemId}/transactions`, { type: "revaluation", price: "6000", date: "2025-02-01" }, 201, "POST /api/asset-items/:id/transactions", "transaction");
    expect(s.row.summary.type).toBe("revaluation");

    await step("PATCH", `/api/transactions/${txId}`, { note: "ghi chú" }, 200, "PATCH /api/transactions/:id", "transaction");
    await step("DELETE", `/api/transactions/${txId}`, undefined, 204, "DELETE /api/transactions/:id", "transaction");
    await step("POST", "/api/price-snapshots", { symbol: "TEST", price: "1", source: "test", capturedAt: "2025-01-01T00:00:00Z" }, 201, "POST /api/price-snapshots", "price_snapshot");
    s = await step("POST", "/api/import/commit", { source: "ssi", csv: SSI_OK, userId: u1.id, groupId }, 200, "POST /api/import/commit", "import");
    expect(s.row.summary.fields).toEqual(["csv", "groupId", "source", "userId"]);

    s = await step("PUT", "/api/investor-profile", { answers: answersAt(2), griTiltEnabled: false }, 200, "PUT /api/investor-profile", "investor_profile");
    expect(s.row.summary.fields).toEqual(["answers", "griTiltEnabled"]);
    await step("DELETE", "/api/investor-profile", undefined, 200, "DELETE /api/investor-profile", "investor_profile");
    await step("DELETE", `/api/asset-items/${itemId}`, undefined, 204, "DELETE /api/asset-items/:id", "asset_item");
    s = await step("DELETE", `/api/asset-groups/${groupId}`, undefined, 204, "DELETE /api/asset-groups/:id", "asset_group");
    expect(s.row.entity_id).toBe(String(groupId));
  });

  it("GET KHÔNG sinh dòng; lỗi 4xx KHÔNG sinh dòng; POST chỉ tính toán KHÔNG sinh dòng", async () => {
    const before = await auditCount(u1.id);
    for (const url of ["/api/asset-classes", `/api/asset-groups?userId=${u1.id}`, "/api/investor-profile", "/api/me/audit", "/api/me/export", "/api/gri/current"]) {
      await call(u1, "GET", url);
    }
    expect(await auditCount(u1.id)).toBe(before);
    expect((await call(u1, "POST", "/api/asset-groups", { name: "" })).statusCode).toBe(400);
    expect((await call(u1, "DELETE", "/api/asset-groups/99999999")).statusCode).toBe(404);
    expect((await call(u1, "PUT", "/api/investor-profile", { answers: {} })).statusCode).toBe(400);
    expect((await call(u1, "POST", "/api/import/commit", { source: "ssi", csv: SSI_OK, userId: u1.id, groupId: 99999999 })).statusCode).toBe(404);
    expect(await auditCount(u1.id)).toBe(before);
    expect((await call(u1, "POST", "/api/import/preview", { source: "ssi", csv: SSI_OK })).statusCode).toBe(200);
    expect((await call(u1, "POST", "/api/weekly-digest", {})).statusCode).toBeLessThan(500);
    expect(await auditCount(u1.id)).toBe(before);
  });

  it("summary KHÔNG chứa giá trị dữ liệu / mật khẩu / token / hash", async () => {
    const r = await pool.query("SELECT summary::text AS s, action, entity_id FROM audit_log WHERE user_id = $1", [u1.id]);
    const all = r.rows.map((x: { s: string; action: string; entity_id: string }) => x.s + x.action + (x.entity_id ?? "")).join("\n");
    for (const bad of [SECRET_NAME, "Khoản-bí-mật-QQQ", "Đổi tên", "ghi chú", "5000", PW, u1.token, "scrypt$", "password"]) {
      expect(all, `không được chứa "${bad}"`).not.toContain(bad);
    }
  });

  it("danh sách route ghi trong mã nguồn ⊆ AUDITED_ROUTES ∪ NON_WRITE_ROUTES (route mới buộc phải quyết định)", () => {
    const dir = dirname(fileURLToPath(import.meta.url));
    const files = [join(dir, "auth.ts"), ...readdirSync(join(dir, "routes")).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts")).map((f) => join(dir, "routes", f))];
    const found = new Set<string>();
    for (const f of files) {
      for (const m of readFileSync(f, "utf8").matchAll(/\b(?:app|instance)\.(post|put|patch|delete)\(\s*"([^"]+)"/g)) {
        found.add(`${m[1]!.toUpperCase()} ${m[2]}`);
      }
    }
    expect(found.size).toBeGreaterThan(15);
    const known = new Set([...Object.keys(AUDITED_ROUTES), ...NON_WRITE_ROUTES]);
    expect([...found].filter((k) => !known.has(k))).toEqual([]);
    // mọi route audit khai báo đều có thật trong mã (không còn mẫu mồ côi)
    expect(Object.keys(AUDITED_ROUTES).filter((k) => !found.has(k))).toEqual([]);
  });
});

describe("audit — đăng nhập", () => {
  it("thành công +1 (result=success); sai mật khẩu +1 (reason, không có mật khẩu); username lạ: user_id NULL, không lưu username nguyên văn", async () => {
    const before = await auditCount(u2.id);
    expect((await app.inject({ method: "POST", url: "/api/auth/login", payload: { username: u2.username, password: PW } })).statusCode).toBe(200);
    expect(await auditCount(u2.id)).toBe(before + 1);
    expect((await lastAudit(u2.id)).summary).toEqual({ result: "success" });

    const bad = await app.inject({ method: "POST", url: "/api/auth/login", payload: { username: u2.username, password: "sai-mat-khau-XYZ" } });
    expect(bad.statusCode).toBe(401);
    expect(await auditCount(u2.id)).toBe(before + 2);
    const row = await lastAudit(u2.id);
    expect(row.summary).toEqual({ result: "failure", reason: "bad_password" });
    expect(JSON.stringify(row)).not.toContain("sai-mat-khau-XYZ");

    const ghost = "ten-khong-ton-tai-ABC";
    const nBefore = ((await pool.query("SELECT count(*)::int AS n FROM audit_log WHERE user_id IS NULL")).rows[0] as { n: number }).n;
    expect((await app.inject({ method: "POST", url: "/api/auth/login", payload: { username: ghost, password: "mat-khau-gia-QWE" } })).statusCode).toBe(401);
    const nulls = await pool.query("SELECT * FROM audit_log WHERE user_id IS NULL ORDER BY id DESC");
    expect(nulls.rows.length).toBe(nBefore + 1);
    const g = nulls.rows[0] as { summary: { reason: string; usernameLen: number; usernameHmac: string } };
    expect(g.summary.reason).toBe("unknown_user");
    expect(g.summary.usernameLen).toBe(ghost.length);
    expect(g.summary.usernameHmac).toMatch(/^[0-9a-f]{12}$/);
    const text = JSON.stringify(nulls.rows[0]);
    expect(text).not.toContain(ghost);
    expect(text).not.toContain("mat-khau-gia-QWE");
  });
});

describe("GET /api/me/audit", () => {
  it("401 không token; chỉ dòng của CHÍNH user; mới → cũ; phân trang cursor không trùng/sót; limit sai → 400", async () => {
    expect((await app.inject({ method: "GET", url: "/api/me/audit" })).statusCode).toBe(401);
    const all = (await call(u1, "GET", "/api/me/audit?limit=200")).json() as { items: Array<{ id: number }>; nextCursor: number | null };
    expect(all.items.length).toBeGreaterThan(10);
    expect(all.nextCursor).toBeNull();
    const ids = all.items.map((i) => i.id);
    expect(ids).toEqual([...ids].sort((a, b) => b - a));
    const mineInDb = await auditCount(u1.id);
    expect(ids.length).toBe(mineInDb);
    // u2 chỉ thấy của u2
    const other = (await call(u2, "GET", "/api/me/audit?limit=200")).json() as { items: Array<{ id: number }> };
    expect(other.items.every((i) => !ids.includes(i.id))).toBe(true);
    // phân trang
    const seen: number[] = [];
    let cursor: number | null = null;
    for (let guard = 0; guard < 50; guard++) {
      const url: string = `/api/me/audit?limit=4${cursor ? `&cursor=${cursor}` : ""}`;
      const page = (await call(u1, "GET", url)).json() as { items: Array<{ id: number }>; nextCursor: number | null };
      expect(page.items.length).toBeLessThanOrEqual(4);
      seen.push(...page.items.map((i) => i.id));
      cursor = page.nextCursor;
      if (!cursor) break;
    }
    expect(seen).toEqual(ids);
    expect((await call(u1, "GET", "/api/me/audit?limit=0")).statusCode).toBe(400);
    expect((await call(u1, "GET", "/api/me/audit?limit=999")).statusCode).toBe(400);
    expect((await call(u1, "GET", `/api/me/audit?userId=${u2.id}`)).json()).toMatchObject({ items: expect.any(Array) });
  });
  it("mặc định 50 dòng", async () => {
    for (let i = 0; i < 55; i++) {
      await pool.query("INSERT INTO audit_log (user_id, action, entity, summary) VALUES ($1,'X','x','{}')", [u2.id]);
    }
    const r = (await call(u2, "GET", "/api/me/audit")).json() as { items: unknown[]; nextCursor: number | null };
    expect(r.items.length).toBe(50);
    expect(r.nextCursor).not.toBeNull();
  });
});

describe("GET /api/me/export", () => {
  it("401; file JSON tải về (Content-Disposition), schemaVersion + exportedAt, đủ dữ liệu của user, KHÔNG password_hash, KHÔNG dữ liệu user khác", async () => {
    expect((await app.inject({ method: "GET", url: "/api/me/export" })).statusCode).toBe(401);
    // dữ liệu có thật cho u1 và u2 (tên duy nhất để dò rò rỉ)
    const g1 = (await call(u1, "POST", "/api/asset-groups", { userId: u1.id, name: "EXPORT-NHOM-U1" })).json() as { id: number };
    const i1 = (await call(u1, "POST", "/api/asset-items", { groupId: g1.id, assetClassCode: "securities", name: "EXPORT-KHOAN-U1" })).json() as { id: number };
    await call(u1, "POST", `/api/asset-items/${i1.id}/transactions`, { type: "buy", qty: "3", price: "111", date: "2025-03-01", note: "EXPORT-GHICHU-U1" });
    await call(u1, "PUT", "/api/investor-profile", { answers: answersAt(1) });
    const g2 = (await call(u2, "POST", "/api/asset-groups", { userId: u2.id, name: "EXPORT-NHOM-U2" })).json() as { id: number };
    await call(u2, "POST", "/api/asset-items", { groupId: g2.id, assetClassCode: "gold", name: "EXPORT-KHOAN-U2" });

    const res = await call(u1, "GET", "/api/me/export");
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-disposition"]).toMatch(/^attachment; filename="smart-invest-export-\d{4}-\d{2}-\d{2}\.json"$/);
    expect(res.headers["content-type"]).toContain("application/json");
    const body = JSON.parse(res.body) as {
      schemaVersion: number; exportedAt: string; user: { id: string; username: string };
      assetGroups: Array<{ name: string; items: Array<{ name: string; assetClassCode: string; transactions: Array<{ note: string | null; type: string }> }> }>;
      investorProfile: { bandId: string } | null; investorProfileHistory: unknown[]; auditLog: Array<{ action: string }>;
    };
    expect(body.schemaVersion).toBe(1);
    expect(Number.isNaN(Date.parse(body.exportedAt))).toBe(false);
    expect(body.user).toMatchObject({ id: u1.id, username: u1.username });
    const g = body.assetGroups.find((x) => x.name === "EXPORT-NHOM-U1")!;
    expect(g.items[0]!.name).toBe("EXPORT-KHOAN-U1");
    expect(g.items[0]!.assetClassCode).toBe("securities");
    expect(g.items[0]!.transactions[0]).toMatchObject({ type: "buy", note: "EXPORT-GHICHU-U1" });
    expect(body.investorProfile).not.toBeNull();
    expect(body.investorProfileHistory.length).toBeGreaterThan(0);
    expect(body.auditLog.length).toBeGreaterThan(5);
    expect(body.auditLog.some((a) => a.action === "POST /api/asset-groups")).toBe(true);
    // không rò rỉ
    expect(res.body).not.toContain("password_hash");
    expect(res.body).not.toContain("passwordHash");
    expect(res.body).not.toContain("scrypt$");
    expect(res.body).not.toContain("EXPORT-NHOM-U2");
    expect(res.body).not.toContain("EXPORT-KHOAN-U2");
    expect(res.body).not.toContain(u2.id);
    // chiều ngược lại
    const r2 = (await call(u2, "GET", "/api/me/export")).body;
    expect(r2).toContain("EXPORT-NHOM-U2");
    expect(r2).not.toContain("EXPORT-NHOM-U1");
    expect(r2).not.toContain("EXPORT-GHICHU-U1");
  });
});

describe("CORS — tên file export đọc được từ trình duyệt", () => {
  it("response có Access-Control-Expose-Headers: Content-Disposition khi gọi từ origin của web", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/me/export",
      headers: { ...H(u2), origin: process.env.APP_ORIGIN ?? "http://127.0.0.1:5173" },
    });
    expect(res.statusCode).toBe(200);
    expect(String(res.headers["access-control-expose-headers"]).toLowerCase()).toContain("content-disposition");
  });
});

describe("DELETE /api/me", () => {
  it("thiếu mật khẩu → 400; sai mật khẩu → 403 (không xoá gì); admin → 409 có lý do (không xoá)", async () => {
    expect((await app.inject({ method: "DELETE", url: "/api/me" })).statusCode).toBe(401);
    expect((await call(u1, "DELETE", "/api/me", {})).statusCode).toBe(400);
    const wrong = await call(u1, "DELETE", "/api/me", { password: "sai-het" });
    expect(wrong.statusCode).toBe(403);
    expect((await pool.query("SELECT 1 FROM app_user WHERE id=$1", [u1.id])).rows.length).toBe(1);
    const a = await call(adm, "DELETE", "/api/me", { password: PW });
    expect(a.statusCode).toBe(409);
    expect(JSON.stringify(a.json())).toContain("quản trị");
    expect((await pool.query("SELECT 1 FROM app_user WHERE id=$1", [adm.id])).rows.length).toBe(1);
    expect((await call(adm, "GET", "/api/me/audit")).statusCode).toBe(200); // admin vẫn dùng được
  });

  it("đúng mật khẩu → xoá TOÀN BỘ dữ liệu của user (nhóm/khoản/giao dịch/hồ sơ/lịch sử/nhật ký), token cũ + đăng nhập lại 401, dữ liệu user khác nguyên vẹn", async () => {
    const count = async (sql: string, p: unknown[]) => ((await pool.query(sql, p)).rows[0] as { n: number }).n;
    expect(await count("SELECT count(*)::int n FROM asset_group WHERE user_id=$1", [u1.id])).toBeGreaterThan(0);
    expect(await count("SELECT count(*)::int n FROM audit_log WHERE user_id=$1", [u1.id])).toBeGreaterThan(0);
    const u2Groups = await count("SELECT count(*)::int n FROM asset_group WHERE user_id=$1", [u2.id]);
    const u2Items = await count("SELECT count(*)::int n FROM asset_item i JOIN asset_group g ON g.id=i.group_id WHERE g.user_id=$1", [u2.id]);

    const del = await call(u1, "DELETE", "/api/me", { password: PW });
    expect(del.statusCode).toBe(200);
    expect(del.json()).toEqual({ deleted: true });

    expect(await count("SELECT count(*)::int n FROM app_user WHERE id=$1", [u1.id])).toBe(0);
    expect(await count("SELECT count(*)::int n FROM asset_group WHERE user_id=$1", [u1.id])).toBe(0);
    expect(await count("SELECT count(*)::int n FROM asset_item i LEFT JOIN asset_group g ON g.id=i.group_id WHERE g.id IS NULL", [])).toBe(0);
    expect(await count('SELECT count(*)::int n FROM "transaction" t LEFT JOIN asset_item i ON i.id=t.item_id WHERE i.id IS NULL', [])).toBe(0);
    for (const t of ["investor_profile", "investor_profile_history", "audit_log"]) {
      expect(await count(`SELECT count(*)::int n FROM ${t} WHERE user_id=$1`, [u1.id]), t).toBe(0);
    }
    // user khác nguyên vẹn
    expect(await count("SELECT count(*)::int n FROM asset_group WHERE user_id=$1", [u2.id])).toBe(u2Groups);
    expect(await count("SELECT count(*)::int n FROM asset_item i JOIN asset_group g ON g.id=i.group_id WHERE g.user_id=$1", [u2.id])).toBe(u2Items);

    // token cũ (HMAC còn hạn) bị từ chối ở MỌI route; đăng nhập lại 401
    for (const [m, url] of [["GET", "/api/me/audit"], ["GET", "/api/asset-classes"], ["GET", "/api/investor-profile"]] as const) {
      expect((await call(u1, m, url)).statusCode, url).toBe(401);
    }
    expect((await app.inject({ method: "POST", url: "/api/auth/login", payload: { username: u1.username, password: PW } })).statusCode).toBe(401);
  });
});
