// Test route GET /api/stress-test (B3-N27 — G3) — DB si_test + auth thật +
// seed gri_daily.csv tạm (scenario từ component thật).
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { promises as fs } from "node:fs";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../index.js";
import { hashPassword } from "../auth.js";
import { createDb } from "../db/repo.js";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { uniqueTestDbName } from "../test-db.js";

const HOST = "127.0.0.1:5533";
const CREDENTIALS = "si:si_local_dev";
const TEST_DB = uniqueTestDbName();
const ADMIN_URL = `postgresql://${CREDENTIALS}@${HOST}/postgres`;
const TEST_URL = `postgresql://${CREDENTIALS}@${HOST}/${TEST_DB}`;
const SECRET = "test-secret-for-b3n27-stress-1234";

let adminPool: Pool;
let pool: Pool;
let app: Awaited<ReturnType<typeof buildApp>>;
let token = "";
let userId = "";

const __dirname = dirname(fileURLToPath(import.meta.url));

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
    ["stressadmin", hashPassword("stress-pass-123")],
  );
  userId = (userRes.rows[0] as { id: string }).id;

  const groupRes = await pool.query(
    `INSERT INTO asset_group (user_id, name) VALUES ($1, 'Stress suite') RETURNING id`,
    [userId],
  );
  const groupId = (groupRes.rows[0] as { id: number }).id;
  const itemRes = await pool.query(
    `INSERT INTO asset_item (class_id, group_id, name)
     VALUES ((SELECT id FROM asset_class WHERE code = 'securities'), $1, 'VIC') RETURNING id`,
    [groupId],
  );
  await pool.query(
    `INSERT INTO "transaction" (item_id, type, qty, price, fee, date) VALUES
     ($1, 'buy', '1000', '60000', '0', '2025-01-10')`,
    [(itemRes.rows[0] as { id: number }).id],
  );

  app = buildApp(created.db);

  const login = await app.inject({
    method: "POST",
    url: "/api/auth/login",
    payload: { username: "stressadmin", password: "stress-pass-123" },
  });
  if (login.statusCode !== 200) {
    const dbg = await pool.query("SELECT username, password_hash FROM app_user");
    console.error(
      "LOGIN DEBUG:",
      login.statusCode,
      login.payload,
      "users in DB:",
      JSON.stringify(dbg.rows.map((r) => ({ u: r.username, h: r.password_hash.slice(0, 20) }))),
    );
  }
  expect(login.statusCode).toBe(200);
  token = (login.json() as { token: string }).token;

  // Ghi gri_daily.csv tạm vào research/data (cwd apps/api → ../../research/data)
  // — CHỈ nếu chưa có (không đè dataset thật; test xong khôi phục)
  const griCsv = join(__dirname, "../../../../research/data/gri_daily.csv");
  try {
    const original = await fs.readFile(griCsv, "utf-8");
    await fs.writeFile(griCsv + ".bak", original, "utf-8");
  } catch {
    // chưa có file — không backup
  }
  // Component market 50 → stress lên 70 → Δ20; dữ liệu tạm cho route
  await fs.writeFile(
    griCsv,
    "date,gri,market_component,macro_component,sentiment_component\n" +
      "2026-10-28,49.8,19.07,18.24,0.5\n2026-11-06,60.49,32.36,15.63,0.5\n",
    "utf-8",
  );
  // .bak vẫn giữ — afterAll khôi phục
}, 30_000);

afterAll(async () => {
  await app.close();
  await pool.end();
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.end();
  // Khôi phục gri_daily.csv thật từ .bak
  const griCsv = join(__dirname, "../../../../research/data/gri_daily.csv");
  try {
    const bak = await fs.readFile(griCsv + ".bak", "utf-8");
    await fs.writeFile(griCsv, bak, "utf-8");
    await fs.rm(griCsv + ".bak");
  } catch {
    // không có .bak — thôi
  }
  delete process.env.APP_TOKEN_SECRET;
}, 30_000);

describe("GET /api/stress-test (B3-N27 — G3)", () => {
  it("thiếu userId → 400; không token → 401 (auth middleware)", async () => {
    const noUser = await app.inject({
      method: "GET",
      url: "/api/stress-test",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(noUser.statusCode).toBe(400);

    const noToken = await app.inject({ method: "GET", url: "/api/stress-test?userId=x" });
    expect(noToken.statusCode).toBe(401);
  });

  it("userId có data → scenarios với market empirical + disclaimer KHÔNG tư vấn", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/api/stress-test?userId=${userId}`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      scenarios: Array<{
        pillar: string;
        currentScore: number;
        stressedScore: number;
        portfolioImpact: number;
        empirical: boolean;
        message: string;
      }>;
      disclaimer: string;
    };
    expect(body.scenarios.length).toBeGreaterThan(0);
    expect(body.disclaimer).toContain("KHÔNG phải tư vấn mua/bán đầu tư");
    // market: current = component thật từ CSV (32.36)
    const market = body.scenarios.find((s) => s.pillar === "market");
    expect(market).toBeDefined();
    expect(market!.stressedScore).toBe(70);
    expect(market!.portfolioImpact).toBeLessThan(0); // sụt giảm
    expect(market!.empirical).toBe(true);
  });

  it("userId không có tài sản → scenarios rỗng graceful", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/stress-test?userId=00000000-0000-0000-0000-000000000009",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { scenarios: unknown[]; disclaimer: string };
    expect(body.scenarios).toEqual([]);
    expect(body.disclaimer).toContain("KHÔNG phải tư vấn mua/bán đầu tư");
  });

  it("sort: trụ sụt nhiều nhất trước (impact tăng dần)", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/api/stress-test?userId=${userId}`,
      headers: { authorization: `Bearer ${token}` },
    });
    const body = res.json() as { scenarios: Array<{ portfolioImpact: number }> };
    for (let i = 1; i < body.scenarios.length; i++) {
      expect(body.scenarios[i - 1].portfolioImpact).toBeLessThanOrEqual(
        body.scenarios[i].portfolioImpact,
      );
    }
  });
});
