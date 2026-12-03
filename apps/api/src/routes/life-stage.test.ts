// Test route GET /api/life-stage (B3-N40 — N7 p2): validate age + shape engine.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../index.js";
import { hashPassword } from "../auth.js";
import { createDb } from "../db/repo.js";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { LIFE_STAGE_DISCLAIMER, LIFE_STAGE_SOURCE } from "@smart-invest/backtest";
import { uniqueTestDbName } from "../test-db.js";

const HOST = "127.0.0.1:5533";
const CREDENTIALS = "si:si_local_dev";
const TEST_DB = uniqueTestDbName();
const ADMIN_URL = `postgresql://${CREDENTIALS}@${HOST}/postgres`;
const TEST_URL = `postgresql://${CREDENTIALS}@${HOST}/${TEST_DB}`;
const SECRET = "test-secret-for-b3n40-lifestage-123";

let adminPool: Pool;
let pool: Pool;
let app: Awaited<ReturnType<typeof buildApp>>;

const USERNAME = "lsadmin";
const PASSWORD = "ls-pass-123";
let token = "";
let userId = "";

beforeAll(async () => {
  process.env.APP_TOKEN_SECRET = SECRET;
  adminPool = new Pool({ connectionString: ADMIN_URL });
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.query(`CREATE DATABASE ${TEST_DB}`);
  const created = createDb(TEST_URL);
  pool = created.pool;
  await migrate(created.db, { migrationsFolder: "./drizzle" });

  const userRes = await pool.query(
    `INSERT INTO app_user (username, password_hash) VALUES ($1, $2) RETURNING id`,
    [USERNAME, hashPassword(PASSWORD)],
  );
  userId = (userRes.rows[0] as { id: string }).id;

  app = buildApp(created.db);

  const login = await app.inject({
    method: "POST",
    url: "/api/auth/login",
    payload: { username: USERNAME, password: PASSWORD },
  });
  expect(login.statusCode).toBe(200);
  token = (login.json() as { token: string }).token;
}, 30_000);

afterAll(async () => {
  await app.close();
  await pool.end();
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.end();
  delete process.env.APP_TOKEN_SECRET;
}, 30_000);

describe("GET /api/life-stage (B3-N40 — N7 p2)", () => {
  it("age sai → 400; userId khác token → 403; không token → 401", async () => {
    const badAge = await app.inject({
      method: "GET",
      url: `/api/life-stage?userId=${userId}&age=999`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(badAge.statusCode).toBe(400);
    expect((badAge.json() as { error: string }).error).toContain("age");

    const badUser = await app.inject({
      method: "GET",
      url: "/api/life-stage?userId=khong-phai-uuid&age=28",
      headers: { authorization: `Bearer ${token}` },
    });
    // si-P0-idor: userId gửi kèm KHÁC user của token → 403 (không còn chỉ là lỗi định dạng)
    expect(badUser.statusCode).toBe(403);

    const noToken = await app.inject({
      method: "GET",
      url: `/api/life-stage?userId=${userId}&age=28`,
    });
    expect(noToken.statusCode).toBe(401);
  });

  it("AC1: shape đúng engine — current/upcoming/passed/goals + source/disclaimer từ engine", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/api/life-stage?userId=${userId}&age=28`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      currentAge: number;
      current: { id: string; label: string } | null;
      upcoming: Array<{ id: string; label: string }>;
      passed: Array<{ id: string }>;
      goals: Array<{ targetType: string; horizonYears: number; note: string }>;
      source: string;
      disclaimer: string;
    };
    expect(body.currentAge).toBe(28);
    expect(body.current).not.toBeNull();
    expect(Array.isArray(body.upcoming)).toBe(true);
    expect(Array.isArray(body.passed)).toBe(true);
    expect(body.goals.length).toBeGreaterThan(0);
    // goals chỉ targetType tài chính (không sản phẩm) — mọi note không nêu sản phẩm
    for (const g of body.goals) {
      expect(g.horizonYears).toBeGreaterThanOrEqual(1);
      expect(g.note.toLowerCase()).not.toMatch(/cổ phiếu|quỹ mở|bảo hiểm|crypto|bitcoin/);
    }
    expect(body.source).toBe(LIFE_STAGE_SOURCE);
    expect(body.disclaimer).toBe(LIFE_STAGE_DISCLAIMER);
  });

  it("dependents → thêm goal dependents_fund; age biên 0/120 OK", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/api/life-stage?userId=${userId}&age=35&dependents=2`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { goals: Array<{ targetType: string }> };
    expect(body.goals.some((g) => g.targetType === "dependents_fund")).toBe(true);

    const edge = await app.inject({
      method: "GET",
      url: `/api/life-stage?userId=${userId}&age=120`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(edge.statusCode).toBe(200);
    const zero = await app.inject({
      method: "GET",
      url: `/api/life-stage?userId=${userId}&age=0`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(zero.statusCode).toBe(200);
  });
});
