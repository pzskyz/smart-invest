// Test route GET /api/valuation-reminders (B3-N38 — H3 nhắc định giá lại)
// — DB si_test + auth thật + seed manual items (overdue / fresh / không manual).
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../index.js";
import { hashPassword } from "../auth.js";
import { createDb } from "../db/repo.js";
import { VALUATION_CYCLE_DAYS, VALUATION_REMINDER_DISCLAIMER } from "./valuation-reminders.js";
import { uniqueTestDbName } from "../test-db.js";

const HOST = "127.0.0.1:5533";
const CREDENTIALS = "si:si_local_dev";
const TEST_DB = uniqueTestDbName();
const ADMIN_URL = `postgresql://${CREDENTIALS}@${HOST}/postgres`;
const TEST_URL = `postgresql://${CREDENTIALS}@${HOST}/${TEST_DB}`;
const SECRET = "test-secret-for-b3n38-reminders-123";

let adminPool: Pool;
let pool: Pool;
let app: Awaited<ReturnType<typeof buildApp>>;

const USERNAME = "remindadmin";
const PASSWORD = "remind-pass-123";
let token = "";
let userId = "";
let otherUserId = "";
let staleId = 0; // manual, không revaluation, created_at cũ → overdue
let freshId = 0; // manual, revaluation 10 ngày trước → KHÔNG overdue
let fixedId = 0; // manual, revaluation cũ nhưng 5 ngày trước → không overdue

beforeAll(async () => {
  process.env.APP_TOKEN_SECRET = SECRET;
  adminPool = new Pool({ connectionString: ADMIN_URL });
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.query(`CREATE DATABASE ${TEST_DB}`);
  const created = createDb(TEST_URL);
  pool = created.pool;
  await migrate(created.db, { migrationsFolder: "./drizzle" });

  const mkUser = async (name: string): Promise<string> => {
    const r = await pool.query(
      `INSERT INTO app_user (username, password_hash) VALUES ($1, $2) RETURNING id`,
      [name, hashPassword(PASSWORD)],
    );
    return (r.rows[0] as { id: string }).id;
  };
  userId = await mkUser(USERNAME);
  otherUserId = await mkUser("remindother");

  const groupRes = await pool.query(
    `INSERT INTO asset_group (user_id, name) VALUES ($1, 'Reminders suite') RETURNING id`,
    [userId],
  );
  const groupId = (groupRes.rows[0] as { id: number }).id;
  const otherGroup = await pool.query(
    `INSERT INTO asset_group (user_id, name) VALUES ($1, 'Other') RETURNING id`,
    [otherUserId],
  );
  const otherGroupId = (otherGroup.rows[0] as { id: number }).id;

  const mkItem = async (
    name: string,
    mode: string,
    groupIdArg: number,
    createdAt?: string,
  ): Promise<number> => {
    const r = await pool.query(
      `INSERT INTO asset_item (class_id, group_id, name, valuation_mode${
        createdAt ? ", created_at" : ""
      })
       VALUES ((SELECT id FROM asset_class WHERE code = 'real_estate'), $1, $2, $3${
         createdAt ? ", $4" : ""
       }) RETURNING id`,
      createdAt ? [groupIdArg, name, mode, createdAt] : [groupIdArg, name, mode],
    );
    return (r.rows[0] as { id: number }).id;
  };

  // manual + created_at 2026-01-01 (quá 180 ngày tới 11/2026), không revaluation
  staleId = await mkItem("Căn hộ Q7", "manual", groupId, "2026-01-01T00:00:00Z");
  // manual + created_at mới (auto now) + revaluation 10 ngày trước
  freshId = await mkItem("Vàng miếngSJC để bàn", "manual", groupId);
  fixedId = await mkItem("Đồng hồ cổ", "manual", groupId);
  // auto mode → KHÔNG nằm trong reminders
  await mkItem("VCB cổ phiếu (auto)", "auto", groupId);
  // user khác: manual overdue — KHÔNG được lọt vào userId chính
  await mkItem("Đất user khác", "manual", otherGroupId, "2026-01-01T00:00:00Z");

  const reval = async (item: number, daysAgo: number): Promise<void> => {
    const d = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    await pool.query(
      `INSERT INTO "transaction" (item_id, type, qty, price, fee, date) VALUES
       ($1, 'revaluation', '1', '100000000', '0', $2)`,
      [item, d],
    );
  };
  await reval(freshId, 10);
  await reval(fixedId, VALUATION_CYCLE_DAYS - 5);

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

describe("GET /api/valuation-reminders (B3-N38 — H3)", () => {
  it("thiếu userId → dùng token; userId khác token → 403; không token → 401", async () => {
    const noUser = await app.inject({
      method: "GET",
      url: "/api/valuation-reminders",
      headers: { authorization: `Bearer ${token}` },
    });
    // si-P0-idor: thiếu userId → dùng user của token (200); userId KHÁC token → 403
    expect(noUser.statusCode).toBe(200);
    const otherUser = await app.inject({
      method: "GET",
      url: "/api/valuation-reminders?userId=00000000-0000-4000-8000-000000000009",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(otherUser.statusCode).toBe(403);

    const noToken = await app.inject({
      method: "GET",
      url: "/api/valuation-reminders?userId=x",
    });
    expect(noToken.statusCode).toBe(401);
  });

  it("AC1: overdue đúng — revaluation gần nhất là mốc (không phải created_at); auto bị lọc", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/api/valuation-reminders?userId=${userId}`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      reminders: Array<{
        itemId: number;
        name: string;
        lastValuedAt: string | null;
        daysSince: number | null;
        overdue: boolean;
      }>;
      cycleDays: number;
      disclaimer: string;
    };

    // 3 manual (stale/fresh/fixed) — auto + user khác KHÔNG lọt
    expect(body.reminders).toHaveLength(3);
    const byId = new Map(body.reminders.map((r) => [r.itemId, r]));

    const stale = byId.get(staleId)!;
    expect(stale.overdue).toBe(true); // created_at 2026-01-01 quá chu kỳ
    expect(stale.daysSince!).toBeGreaterThan(VALUATION_CYCLE_DAYS);

    const fresh = byId.get(freshId)!;
    expect(fresh.overdue).toBe(false); // revaluation 10 ngày trước — mốc là revaluation
    expect(fresh.daysSince).toBe(10);
    expect(fresh.lastValuedAt).not.toBeNull();

    const fixed = byId.get(fixedId)!;
    expect(fixed.overdue).toBe(false); // 175 ngày < 180
    expect(fixed.daysSince).toBe(VALUATION_CYCLE_DAYS - 5);

    expect(body.cycleDays).toBe(VALUATION_CYCLE_DAYS);
    expect(body.disclaimer).toBe(VALUATION_REMINDER_DISCLAIMER);
  });

  it("scope userId: user khác chỉ thấy sổ của mình (không trộn)", async () => {
    const login = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { username: "remindother", password: PASSWORD },
    });
    const otherToken = (login.json() as { token: string }).token;
    const res = await app.inject({
      method: "GET",
      url: `/api/valuation-reminders?userId=${otherUserId}`,
      headers: { authorization: `Bearer ${otherToken}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { reminders: Array<{ name: string }> };
    expect(body.reminders).toHaveLength(1);
    expect(body.reminders[0]?.name).toBe("Đất user khác");
  });

  it("AC2: user không có manual item → reminders [] (không crash)", async () => {
    const u3 = await pool.query(
      `INSERT INTO app_user (username, password_hash) VALUES ($1, $2) RETURNING id`,
      ["remindempty", hashPassword(PASSWORD)],
    );
    const emptyId = (u3.rows[0] as { id: string }).id;
    await pool.query(
      `INSERT INTO asset_group (user_id, name) VALUES ($1, 'Trống') RETURNING id`,
      [emptyId],
    );
    const login = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { username: "remindempty", password: PASSWORD },
    });
    const emptyToken = (login.json() as { token: string }).token;
    const res = await app.inject({
      method: "GET",
      url: `/api/valuation-reminders?userId=${emptyId}`,
      headers: { authorization: `Bearer ${emptyToken}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { reminders: unknown[] };
    expect(body.reminders).toEqual([]);
  });
});
