import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { createHmac } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buildApp } from "./index.js";
import { hashPassword, verifyPassword, verifyToken, signToken } from "./auth.js";
import { createDb } from "./db/repo.js";
import { uniqueTestDbName } from "./test-db.js";

// Test tích hợp Auth/User MVP (B3-N16) — chạy trên DB test riêng `si_test`:
// tạo từ container si-postgres, migrate 0000→0003, test, rồi XÓA DB (luật 0.10).
const HOST = "127.0.0.1:5533";
const CREDENTIALS = "si:si_local_dev";
const TEST_DB = uniqueTestDbName();
const ADMIN_URL = `postgresql://${CREDENTIALS}@${HOST}/postgres`;
const TEST_URL = `postgresql://${CREDENTIALS}@${HOST}/${TEST_DB}`;
const SECRET = "test-secret-for-b3n16-12345678";

let adminPool: Pool;
let pool: Pool;
let app: Awaited<ReturnType<typeof buildApp>>;

const TEST_USERNAME = "testadmin";
const TEST_PASSWORD = "correct-horse-battery";
let testUserId = "";

beforeAll(async () => {
  process.env.APP_TOKEN_SECRET = SECRET;
  adminPool = new Pool({ connectionString: ADMIN_URL });
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.query(`CREATE DATABASE ${TEST_DB}`);
  const created = createDb(TEST_URL);
  pool = created.pool;
  await migrate(created.db, { migrationsFolder: "./drizzle" });

  // Seed user test trực tiếp (hash scrypt cùng format auth.ts)
  const hash = hashPassword(TEST_PASSWORD);
  const res = await pool.query(
    `INSERT INTO app_user (username, password_hash) VALUES ($1, $2) RETURNING id`,
    [TEST_USERNAME, hash],
  );
  testUserId = (res.rows[0] as { id: string }).id;

  app = buildApp(created.db);
}, 30_000);

afterAll(async () => {
  await app.close();
  await pool.end();
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.end();
  delete process.env.APP_TOKEN_SECRET;
}, 30_000);

describe("hashPassword/verifyPassword — scrypt (B3-N16)", () => {
  it("hash đúng format scrypt$salt$hash + verify đúng/sai", () => {
    const h = hashPassword("abc123");
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(h.split("$").length).toBe(3);
    expect(verifyPassword("abc123", h)).toBe(true);
    expect(verifyPassword("abc123-sai", h)).toBe(false);
    // Format lạ → false, không throw
    expect(verifyPassword("abc123", "plain-not-hash")).toBe(false);
  });

  it("token sign/verify: đúng → userId; sai HMAC → null; hết hạn → null", () => {
    const token = signToken(testUserId);
    expect(verifyToken(token)).toEqual({ userId: testUserId });

    // HMAC sai (token ký với secret khác)
    const forged = `${testUserId}.${Date.now() + 60_000}.${createHmac("sha256", "wrong-secret").update(`${testUserId}.${Date.now() + 60_000}`).digest("hex")}`;
    expect(verifyToken(forged)).toBeNull();

    // Hết hạn (expiry quá khứ — HMAC đúng secret)
    const expiredMs = Date.now() - 1000;
    const expired = `${testUserId}.${expiredMs}.${createHmac("sha256", SECRET).update(`${testUserId}.${expiredMs}`).digest("hex")}`;
    expect(verifyToken(expired)).toBeNull();
  });
});

describe("POST /api/auth/login + middleware protect (B3-N16)", () => {
  it("login đúng → 200 {token, userId}; token dùng gọi /api được", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { username: TEST_USERNAME, password: TEST_PASSWORD },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { token: string; userId: string };
    expect(body.userId).toBe(testUserId);
    expect(body.token.split(".").length).toBe(3);

    // Token hợp lệ → route /api qua middleware
    const protectedRes = await app.inject({
      method: "GET",
      url: "/api/asset-classes",
      headers: { authorization: `Bearer ${body.token}` },
    });
    expect(protectedRes.statusCode).toBe(200);
  });

  it("login sai password → 401", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { username: TEST_USERNAME, password: "sai-password" },
    });
    expect(res.statusCode).toBe(401);
    expect((res.json() as { error: string }).error).toContain("Sai username");
  });

  it("route protect: không token → 401; token sai → 401; health + login vẫn qua", async () => {
    const noToken = await app.inject({ method: "GET", url: "/api/asset-classes" });
    expect(noToken.statusCode).toBe(401);

    const badToken = await app.inject({
      method: "GET",
      url: "/api/asset-classes",
      headers: { authorization: "Bearer khong-hop-le" },
    });
    expect(badToken.statusCode).toBe(401);

    // Public paths không cần token
    const health = await app.inject({ method: "GET", url: "/health" });
    expect(health.statusCode).toBe(200);
    const loginProbe = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { username: TEST_USERNAME, password: TEST_PASSWORD },
    });
    expect(loginProbe.statusCode).toBe(200);
  });

  it("AUTH_DISABLED=1 → không token vẫn qua middleware (dev fallback)", async () => {
    vi.stubEnv("AUTH_DISABLED", "1");
    try {
      const res = await app.inject({ method: "GET", url: "/api/asset-classes" });
      expect(res.statusCode).toBe(200);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("rate-limit login: request thứ 11 trong phút → 429 (app riêng sạch quota)", async () => {
    // App riêng — quota rate-limit per instance; pool riêng phải end() trước
    // khi afterAll DROP si_test (luật 0.10 — không leak connection).
    const created = createDb(TEST_URL);
    const freshApp = buildApp(created.db);
    const statuses: number[] = [];
    try {
      for (let i = 0; i < 12; i++) {
        const res = await freshApp.inject({
          method: "POST",
          url: "/api/auth/login",
          payload: { username: TEST_USERNAME, password: "sai" },
        });
        statuses.push(res.statusCode);
        if (res.statusCode === 429) break;
      }
    } finally {
      await freshApp.close();
      await created.pool.end();
    }
    expect(statuses).toContain(429);
  });
});
