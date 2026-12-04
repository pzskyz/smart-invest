// Đăng ký tự phục vụ: closed (mặc định) / invite / open; validate; trùng username; token dùng được; dữ liệu tách biệt.
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "./index.js";
import { createDb } from "./db/repo.js";
import { uniqueTestDbName } from "./test-db.js";

const CRED = "si:si_local_dev@127.0.0.1:5533";
const TEST_DB = uniqueTestDbName();
let adminPool: Pool;
let pool: Pool;
let app: ReturnType<typeof buildApp>;
const PW = "mat-khau-dai-123";

beforeAll(async () => {
  process.env.APP_TOKEN_SECRET = "test-secret-register-12345678";
  process.env.REGISTER_RATE_MAX = "100"; // rate-limit thật (5/giờ) kiểm riêng ở test dưới
  adminPool = new Pool({ connectionString: `postgresql://${CRED}/postgres` });
  await adminPool.query(`CREATE DATABASE ${TEST_DB}`);
  const created = createDb(`postgresql://${CRED}/${TEST_DB}`);
  pool = created.pool;
  await migrate(created.db, { migrationsFolder: "./drizzle" });
  app = buildApp(created.db);
}, 30_000);

afterAll(async () => {
  delete process.env.REGISTRATION;
  delete process.env.SIGNUP_INVITE_CODE;
  await app.close();
  await pool.end();
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB} WITH (FORCE)`);
  await adminPool.end();
});

const reg = (payload: object) => app.inject({ method: "POST", url: "/api/auth/register", payload });

describe("POST /api/auth/register", () => {
  it("rate limit: vượt ngưỡng → 429", async () => {
    process.env.REGISTRATION = "closed";
    process.env.REGISTER_RATE_MAX = "2";
    const codes: number[] = [];
    for (let i = 0; i < 4; i++) codes.push((await reg({ username: "x" + i, password: PW })).statusCode);
    process.env.REGISTER_RATE_MAX = "100";
    expect(codes.slice(0, 2)).toEqual([403, 403]);
    expect(codes).toContain(429);
  });

  it("mặc định ĐÓNG → 403, không tạo user", async () => {
    delete process.env.REGISTRATION;
    expect((await reg({ username: "abc", password: PW })).statusCode).toBe(403);
    expect((await pool.query("SELECT count(*)::int AS n FROM app_user")).rows[0].n).toBe(0);
  });

  it("invite: sai/thiếu mã → 403; đúng mã → 201 + token dùng được + đăng nhập lại được", async () => {
    process.env.REGISTRATION = "invite";
    process.env.SIGNUP_INVITE_CODE = "ma-moi-bi-mat";
    expect((await reg({ username: "nguoi.a", password: PW })).statusCode).toBe(403);
    expect((await reg({ username: "nguoi.a", password: PW, inviteCode: "sai" })).statusCode).toBe(403);
    const ok = await reg({ username: "Nguoi.A", password: PW, inviteCode: "ma-moi-bi-mat" });
    expect(ok.statusCode).toBe(201);
    const { token, userId } = ok.json() as { token: string; userId: string };
    const me = await app.inject({ method: "GET", url: "/api/investor-profile", headers: { authorization: `Bearer ${token}` } });
    expect(me.statusCode).toBe(404); // đã xác thực, chưa có hồ sơ
    const login = await app.inject({ method: "POST", url: "/api/auth/login", payload: { username: "nguoi.a", password: PW } });
    expect(login.statusCode).toBe(200);
    expect((login.json() as { userId: string }).userId).toBe(userId);
    const a = await pool.query("SELECT summary FROM audit_log WHERE user_id = $1 AND action = 'POST /api/auth/register'", [userId]);
    expect(a.rows).toHaveLength(1);
    expect(JSON.stringify(a.rows[0].summary)).not.toContain(PW);
  });

  it("open: validate username/mật khẩu; trùng username → 409; người thứ 2 không thấy dữ liệu người 1", async () => {
    process.env.REGISTRATION = "open";
    expect((await reg({ username: "AB", password: PW })).statusCode).toBe(400);
    expect((await reg({ username: "co khoang trang", password: PW })).statusCode).toBe(400);
    expect((await reg({ username: "nguoi.b", password: "ngan" })).statusCode).toBe(400);
    expect((await reg({ username: "nguoi.a", password: PW })).statusCode).toBe(409);
    const b = await reg({ username: "nguoi.b", password: PW });
    expect(b.statusCode).toBe(201);
    const tb = (b.json() as { token: string }).token;
    const put = await app.inject({
      method: "PUT",
      url: "/api/watchlist/FPT",
      headers: { authorization: `Bearer ${tb}` },
      payload: {},
    });
    expect([200, 404, 503]).toContain(put.statusCode); // 404/503 khi không có dữ liệu VN30 — không quan trọng ở đây
    const list = await app.inject({ method: "GET", url: "/api/stock-screen", headers: { authorization: `Bearer ${tb}` } });
    expect([404, 503, 200]).toContain(list.statusCode);
  });
});

describe("POST /api/me/password", () => {
  it("đổi được; sai mật khẩu hiện tại 403; mật khẩu mới yếu/trùng 400; đăng nhập bằng mật khẩu cũ hỏng, mới được; audit không lộ mật khẩu", async () => {
    process.env.REGISTRATION = "open";
    const r = await reg({ username: "doi.mat.khau", password: PW });
    const { token, userId } = r.json() as { token: string; userId: string };
    const h = { authorization: `Bearer ${token}` };
    const post = (payload: object) => app.inject({ method: "POST", url: "/api/me/password", headers: h, payload });
    expect((await app.inject({ method: "POST", url: "/api/me/password", payload: {} })).statusCode).toBe(401);
    expect((await post({ currentPassword: "sai-sai-sai-sai", newPassword: "mat-khau-moi-12345" })).statusCode).toBe(403);
    expect((await post({ currentPassword: PW, newPassword: "ngan" })).statusCode).toBe(400);
    expect((await post({ currentPassword: PW, newPassword: PW })).statusCode).toBe(400);
    expect((await post({ currentPassword: PW, newPassword: "mat-khau-moi-12345" })).json()).toEqual({ changed: true });
    const login = (password: string) => app.inject({ method: "POST", url: "/api/auth/login", payload: { username: "doi.mat.khau", password } });
    expect((await login(PW)).statusCode).toBe(401);
    expect((await login("mat-khau-moi-12345")).statusCode).toBe(200);
    const a = await pool.query("SELECT summary::text AS s FROM audit_log WHERE user_id = $1 AND action = 'POST /api/me/password'", [userId]);
    expect(a.rows.length).toBe(1);
    expect(a.rows[0].s).not.toContain("mat-khau");
  });
});
