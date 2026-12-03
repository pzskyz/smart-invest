// B3-N21 — test API GET /api/tax-report (auth middleware + FIFO qua DB thật).
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../index.js";
import { createDb } from "../db/repo.js";
import { hashPassword } from "../auth.js";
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
  process.env.APP_TOKEN_SECRET = "test-secret-for-b3n21-12345678";
  adminPool = new Pool({ connectionString: ADMIN_URL });
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.query(`CREATE DATABASE ${TEST_DB}`);
  const created = createDb(TEST_URL);
  pool = created.pool;
  await migrate(created.db, { migrationsFolder: "./drizzle" });
  app = buildApp(created.db);

  // Login để lấy token (auth middleware B3-N16)
  const login = await app.inject({
    method: "POST",
    url: "/api/auth/login",
    payload: { username: "taxadmin", password: "taxpass123" },
  });
  if (login.statusCode === 401) {
    // seed user thủ công (scrypt hash cùng format auth.ts)
    const { randomBytes, scryptSync } = await import("node:crypto");
    const salt = randomBytes(16).toString("hex");
    const hash = scryptSync("taxpass123", salt, 64).toString("hex");
    await pool.query(
      `INSERT INTO app_user (username, password_hash) VALUES ($1, $2)`,
      ["taxadmin", `scrypt$${salt}$${hash}`],
    );
    const retry = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { username: "taxadmin", password: "taxpass123" },
    });
    token = (retry.json() as { token: string }).token;
  } else {
    token = (login.json() as { token: string }).token;
  }
  const me = await pool.query("SELECT id FROM app_user WHERE username = 'taxadmin'");
  USER_ID = (me.rows[0] as { id: string }).id;
}, 30_000);

afterAll(async () => {
  await app.close();
  await pool.end();
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.end();
  delete process.env.APP_TOKEN_SECRET;
}, 30_000);

// si-P0-idor: dữ liệu phải thuộc chính user đăng nhập (taxadmin) — lấy id thật sau login
let USER_ID = "";

async function seedFixture(): Promise<void> {
  // asset_class cần 1 class có code "stock"; item + group user USER_ID; 3 tx đa năm
  const cls = await pool.query(
    `INSERT INTO asset_class (code, name) VALUES ('stock-b3n21', 'Cổ phiếu test') RETURNING id`,
  );
  const classId = (cls.rows[0] as { id: number }).id;
  const grp = await pool.query(
    `INSERT INTO asset_group (user_id, name) VALUES ($1, 'Danh mục thuế') RETURNING id`,
    [USER_ID],
  );
  const groupId = (grp.rows[0] as { id: number }).id;
  const item = await pool.query(
    `INSERT INTO asset_item (class_id, group_id, name) VALUES ($1, $2, 'VCB') RETURNING id`,
    [classId, groupId],
  );
  const itemId = (item.rows[0] as { id: number }).id;
  const txs: Array<[string, string, string, string, string]> = [
    ["buy", "1000", "50000", "0", "2024-01-15T03:00:00Z"],
    ["sell", "600", "60000", "10000", "2024-08-20T03:00:00Z"],
    ["dividend", "600", "1500", "0", "2025-03-10T03:00:00Z"],
    ["sell", "400", "65000", "8000", "2025-09-01T03:00:00Z"],
  ];
  for (const [type, qty, price, fee, date] of txs) {
    await pool.query(
      `INSERT INTO transaction (item_id, type, qty, price, fee, date) VALUES ($1, $2, $3, $4, $5, $6)`,
      [itemId, type, qty, price, fee, date],
    );
  }
}

describe("GET /api/tax-report — FIFO theo năm (B3-N21)", () => {
  it("AC4: không token → 401; thiếu userId → dùng token; userId khác token → 403", async () => {
    const noToken = await app.inject({ method: "GET", url: "/api/tax-report?userId=x" });
    expect(noToken.statusCode).toBe(401);

    const noUser = await app.inject({
      method: "GET",
      url: "/api/tax-report",
      headers: { authorization: `Bearer ${token}` },
    });
    // si-P0-idor: thiếu userId → dùng user của token (200); userId KHÁC token → 403
    expect(noUser.statusCode).toBe(200);
    const otherUser = await app.inject({
      method: "GET",
      url: "/api/tax-report?userId=00000000-0000-4000-8000-000000000009",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(otherUser.statusCode).toBe(403);
  });

  it("AC1-AC3: trả FIFO theo năm + disclaimer; lọc year=2024 đúng số", async () => {
    await seedFixture();
    const res = await app.inject({
      method: "GET",
      url: `/api/tax-report?userId=${USER_ID}&year=2024`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      years: Array<{
        year: number;
        sellProceeds: number;
        tax0_1: number;
        dividends: number;
        fees: number;
        realizedPnl: number;
        byItem: Array<{ itemName: string }>;
      }>;
      disclaimer: string;
    };
    expect(body.disclaimer).toContain("KHÔNG thay thế quyết toán thuế");
    expect(body.years).toHaveLength(1);
    const y2024 = body.years[0];
    expect(y2024.year).toBe(2024);
    // proceeds 2024 = 600×60k = 36M; tax0_1 = 36k
    expect(y2024.sellProceeds).toBe(36_000_000);
    expect(y2024.tax0_1).toBeCloseTo(36_000);
    // FIFO: 600@50k = 30M cost → pnl = 6M
    expect(y2024.realizedPnl).toBe(6_000_000);
    // fees 2024 = 10k (tx sell)
    expect(y2024.fees).toBe(10_000);
    expect(y2024.byItem[0].itemName).toBe("VCB");
  });

  it("AC4: không lọc year → tất cả năm có dữ liệu (2024 + 2025)", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/api/tax-report?userId=${USER_ID}`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { years: Array<{ year: number; dividends: number; realizedPnl: number }> };
    expect(body.years.map((y) => y.year)).toEqual([2024, 2025]);
    // 2025: dividend 600×1500 = 900k; sell 400×65k khớp lot còn 400@50k → pnl = 400×65k − 400×50k = 6M
    const y2025 = body.years[1];
    expect(y2025.dividends).toBe(900_000);
    expect(y2025.realizedPnl).toBe(6_000_000);
  });

  it("userId không có data → years rỗng + disclaimer vẫn có", async () => {
    // si-P0-idor: dữ liệu rỗng phải thử bằng CHÍNH user rỗng (token đó), không dùng userId lạ
    await pool.query("INSERT INTO app_user (username, password_hash) VALUES ('taxempty', $1)", [hashPassword("taxempty-pass-123")]);
    const emptyLogin = await app.inject({ method: "POST", url: "/api/auth/login", payload: { username: "taxempty", password: "taxempty-pass-123" } });
    const emptyToken = (emptyLogin.json() as { token: string }).token;
    const res = await app.inject({
      method: "GET",
      url: "/api/tax-report",
      headers: { authorization: `Bearer ${emptyToken}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { years: unknown[]; disclaimer: string };
    expect(body.years).toEqual([]);
    expect(body.disclaimer).toContain("KHÔNG thay thế quyết toán thuế");
  });
});
