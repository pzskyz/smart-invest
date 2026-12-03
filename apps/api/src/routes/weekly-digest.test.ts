// POST /api/weekly-digest: route chạy OK với 1 Content-Type; header bị nhân đôi
// ("application/json, application/json" — hậu quả khi client gửi cả Content-Type và content-type)
// bị Fastify từ chối 415 → lỗi nằm ở CLIENT, không phải route.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { buildApp } from "../index.js";
import { hashPassword } from "../auth.js";
import { createDb } from "../db/repo.js";
import { uniqueTestDbName } from "../test-db.js";

const HOST = "127.0.0.1:5533";
const CREDENTIALS = "si:si_local_dev";
const TEST_DB = uniqueTestDbName();
const ADMIN_URL = `postgresql://${CREDENTIALS}@${HOST}/postgres`;
const TEST_URL = `postgresql://${CREDENTIALS}@${HOST}/${TEST_DB}`;

let adminPool: Pool;
let pool: Pool;
let app: Awaited<ReturnType<typeof buildApp>>;
let token = "";

beforeAll(async () => {
  process.env.APP_TOKEN_SECRET = "test-secret-weekly-digest-415";
  adminPool = new Pool({ connectionString: ADMIN_URL });
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.query(`CREATE DATABASE ${TEST_DB}`);
  const created = createDb(TEST_URL);
  pool = created.pool;
  await migrate(created.db, { migrationsFolder: "./drizzle" });
  await pool.query("INSERT INTO app_user (username, password_hash) VALUES ('digestuser', $1)", [hashPassword("digest-pass-123")]);
  app = buildApp(created.db);
  const login = await app.inject({ method: "POST", url: "/api/auth/login", payload: { username: "digestuser", password: "digest-pass-123" } });
  token = (login.json() as { token: string }).token;
}, 60_000);

afterAll(async () => {
  await app.close();
  await pool.end();
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.end();
  delete process.env.APP_TOKEN_SECRET;
}, 30_000);

const post = (contentType: string) =>
  app.inject({
    method: "POST",
    url: "/api/weekly-digest",
    headers: { authorization: `Bearer ${token}`, "content-type": contentType },
    payload: JSON.stringify({ portfolioSummary: { totalVND: 1_000_000, byCurrency: [], unpriced: [], disclaimer: "" }, griCurrent: null, reminders: null, savingsBest: null }),
  });

describe("POST /api/weekly-digest", () => {
  it("1 Content-Type application/json → 200 + sections", async () => {
    const res = await post("application/json");
    expect(res.statusCode).toBe(200);
    expect(Array.isArray((res.json() as { sections: unknown[] }).sections)).toBe(true);
  });

  it("Content-Type nhân đôi 'application/json, application/json' → 415 (nguyên nhân thật của lỗi từ Dashboard)", async () => {
    const res = await post("application/json, application/json");
    expect(res.statusCode).toBe(415);
  });

  it("không token → 401", async () => {
    const res = await app.inject({ method: "POST", url: "/api/weekly-digest", headers: { "content-type": "application/json" }, payload: "{}" });
    expect(res.statusCode).toBe(401);
  });
});
