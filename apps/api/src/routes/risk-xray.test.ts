// Test route GET /api/risk-xray (B3-N25) — DB test riêng si_test + auth thật
// (login Bearer). Seed data: 2 class với transactions để amount > 0.
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { computeRiskXray } from "@smart-invest/backtest";
import { buildApp } from "../index.js";
import { hashPassword } from "../auth.js";
import { createDb } from "../db/repo.js";
import { uniqueTestDbName } from "../test-db.js";

const HOST = "127.0.0.1:5533";
const CREDENTIALS = "si:si_local_dev";
const TEST_DB = uniqueTestDbName();
const ADMIN_URL = `postgresql://${CREDENTIALS}@${HOST}/postgres`;
const TEST_URL = `postgresql://${CREDENTIALS}@${HOST}/${TEST_DB}`;
const SECRET = "test-secret-for-b3n25-xray-12345";

let adminPool: Pool;
let pool: Pool;
let app: Awaited<ReturnType<typeof buildApp>>;

const USERNAME = "xrayadmin";
const PASSWORD = "xray-test-pass-123";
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

  const groupRes = await pool.query(
    `INSERT INTO asset_group (user_id, name) VALUES ($1, 'Xray suite') RETURNING id`,
    [userId],
  );
  const groupId = (groupRes.rows[0] as { id: number }).id;

  // 2 class: securities (buy 60M) + debt (buy 40M)
  const secRes = await pool.query(
    `INSERT INTO asset_item (class_id, group_id, name)
     VALUES ((SELECT id FROM asset_class WHERE code = 'securities'), $1, 'VIC') RETURNING id`,
    [groupId],
  );
  const debtRes = await pool.query(
    `INSERT INTO asset_item (class_id, group_id, name)
     VALUES ((SELECT id FROM asset_class WHERE code = 'debt'), $1, 'TP ngân hàng') RETURNING id`,
    [groupId],
  );
  const secId = (secRes.rows[0] as { id: number }).id;
  const debtId = (debtRes.rows[0] as { id: number }).id;

  await pool.query(
    `INSERT INTO "transaction" (item_id, type, qty, price, fee, date) VALUES
     ($1, 'buy', '1000', '60000', '0', '2025-01-10')`,
    [secId],
  );
  await pool.query(
    `INSERT INTO "transaction" (item_id, type, qty, price, fee, date) VALUES
     ($1, 'buy', '400', '100000', '0', '2025-02-10')`,
    [debtId],
  );

  app = buildApp(created.db);

  const login = await app.inject({
    method: "POST",
    url: "/api/auth/login",
    payload: { username: USERNAME, password: PASSWORD },
  });
  expect(login.statusCode).toBe(200);
  const body = login.json() as { token: string };
  token = body.token;
}, 30_000);

afterAll(async () => {
  await app.close();
  await pool.end();
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.end();
  delete process.env.APP_TOKEN_SECRET;
}, 30_000);

describe("GET /api/risk-xray (B3-N25 — G2 phần 1)", () => {
  it("thiếu userId → dùng token; userId khác token → 403; không token → 401 (auth middleware)", async () => {
    const noUser = await app.inject({
      method: "GET",
      url: "/api/risk-xray",
      headers: { authorization: `Bearer ${token}` },
    });
    // si-P0-idor: thiếu userId → dùng user của token (200); userId KHÁC token → 403
    expect(noUser.statusCode).toBe(200);
    const otherUser = await app.inject({
      method: "GET",
      url: "/api/risk-xray?userId=00000000-0000-4000-8000-000000000009",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(otherUser.statusCode).toBe(403);

    const noToken = await app.inject({ method: "GET", url: "/api/risk-xray?userId=x" });
    expect(noToken.statusCode).toBe(401);
  });

  it("userId không có items → totalAmount 0 + byFactor [] graceful + disclaimer", async () => {
    // si-P0-idor: dữ liệu rỗng phải thử bằng CHÍNH user rỗng (token đó), không dùng userId lạ
    await pool.query("INSERT INTO app_user (username, password_hash) VALUES ('xrayempty', $1)", [hashPassword("xrayempty-pass-123")]);
    const emptyLogin = await app.inject({ method: "POST", url: "/api/auth/login", payload: { username: "xrayempty", password: "xrayempty-pass-123" } });
    const emptyToken = (emptyLogin.json() as { token: string }).token;
    const res = await app.inject({
      method: "GET",
      url: "/api/risk-xray",
      headers: { authorization: `Bearer ${emptyToken}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      totalAmount: number;
      byFactor: unknown[];
      disclaimer: string;
    };
    expect(body.totalAmount).toBe(0);
    expect(body.byFactor).toEqual([]);
    expect(body.disclaimer).toContain("KHÔNG phải khuyến nghị mua/bán đầu tư");
  });

  it("userId có data → byFactor exposure đúng (securities 60M + debt 40M → 1M)", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/api/risk-xray?userId=${userId}`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      totalAmount: number;
      byFactor: Array<{ factor: string; exposure: number }>;
      overlapWarnings: unknown[];
      diversificationScore: number;
      disclaimer: string;
    };
    // net invested: 1000×60k = 60M (securities) + 400×100k = 40M (debt)
    expect(body.totalAmount).toBe(100_000_000);

    // securities (60%): market .6×.6 = .36; credit .25×.6 = .15; sentiment .15×.6 = .09
    // debt (40%): credit .6×.4 = .24; macro .4×.4 = .16
    const market = body.byFactor.find((f) => f.factor === "market")!;
    expect(market.exposure).toBeCloseTo(0.36, 6);
    const credit = body.byFactor.find((f) => f.factor === "credit")!;
    expect(credit.exposure).toBeCloseTo(0.15 + 0.24, 6);
    const macro = body.byFactor.find((f) => f.factor === "macro")!;
    expect(macro.exposure).toBeCloseTo(0.16, 6);

    // exposure tổng = 1
    const sum = body.byFactor.reduce((s, f) => s + f.exposure, 0);
    expect(sum).toBeCloseTo(1, 6);

    // diversificationScore 0–100
    expect(body.diversificationScore).toBeGreaterThanOrEqual(0);
    expect(body.diversificationScore).toBeLessThanOrEqual(100);
    // disclaimer từ response
    expect(body.disclaimer).toContain("KHÔNG phải khuyến nghị mua/bán đầu tư");
  });
});

// ── si-correctness-sweep: quy đổi tiền tệ theo asset_item.currency (không cộng thô USD như VND) ──
describe("GET /api/risk-xray — quy đổi VND theo asset_item.currency", () => {
  let u2 = "";
  let u2Token = "";
  beforeAll(async () => {
    const u = await pool.query("INSERT INTO app_user (username, password_hash) VALUES ('xrayfx', $1) RETURNING id", [hashPassword("xray-fx-pass-123")]);
    u2 = (u.rows[0] as { id: string }).id;
    const g = await pool.query("INSERT INTO asset_group (user_id, name) VALUES ($1, 'FX suite') RETURNING id", [u2]);
    const gid = (g.rows[0] as { id: number }).id;
    const add = async (cls: string, name: string, cur: string, qty: number, price: number) => {
      const it = await pool.query(
        "INSERT INTO asset_item (class_id, group_id, name, currency) VALUES ((SELECT id FROM asset_class WHERE code = $1), $2, $3, $4) RETURNING id",
        [cls, gid, name, cur],
      );
      await pool.query('INSERT INTO "transaction" (item_id, type, qty, price, fee, date) VALUES ($1, \'buy\', $2, $3, \'0\', \'2025-01-10\')', [(it.rows[0] as { id: number }).id, String(qty), String(price)]);
    };
    await add("securities", "CK VND", "VND", 1000, 50_000); // 50.000.000 VND
    await add("crypto", "Crypto USD", "USD", 1, 1000); // 1.000 USD
    // si-P0-idor: đọc dữ liệu u2 bằng token CỦA u2
    const l = await app.inject({ method: "POST", url: "/api/auth/login", payload: { username: "xrayfx", password: "xray-fx-pass-123" } });
    u2Token = (l.json() as { token: string }).token;
  });

  it("khoản USD được nhân tỷ giá: totalAmount = 50tr + 1.000×rate (KHÔNG phải 50.001.000 như cộng thô)", async () => {
    const auth = { authorization: `Bearer ${u2Token}` };
    const sum = await app.inject({ method: "GET", url: `/api/portfolio/summary?userId=${u2}`, headers: auth });
    const rate = (sum.json() as { meta: { usdRate: number } }).meta.usdRate;
    expect(rate).toBeGreaterThan(20000);
    const res = await app.inject({ method: "GET", url: `/api/risk-xray?userId=${u2}`, headers: auth });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { totalAmount: number; valuationBasis: string; valuationBasisLabel: string; warnings: unknown[]; unpriced: unknown[] };
    expect(body.totalAmount).toBeCloseTo(50_000_000 + 1000 * rate, 3);
    expect(body.totalAmount).not.toBe(50_001_000);
    expect(body.valuationBasis).toBe("net_invested");
    expect(body.valuationBasisLabel).toContain("vốn đã bỏ vào");
    expect(body.warnings).toEqual([]);
    expect(body.unpriced).toEqual([]);
  });

  it("tỷ trọng từng factor = engine chạy trên số ĐÃ quy đổi (crypto ≈ 34%, không phải ≈ 0,002%)", async () => {
    const auth = { authorization: `Bearer ${u2Token}` };
    const sum = await app.inject({ method: "GET", url: `/api/portfolio/summary?userId=${u2}`, headers: auth });
    const rate = (sum.json() as { meta: { usdRate: number } }).meta.usdRate;
    const res = await app.inject({ method: "GET", url: `/api/risk-xray?userId=${u2}`, headers: auth });
    const body = res.json() as { byFactor: unknown };
    const expected = computeRiskXray([
      { assetClass: "securities", amount: 50_000_000 },
      { assetClass: "crypto", amount: 1000 * rate },
    ]);
    expect(body.byFactor).toEqual(expected.byFactor);
    // đối chứng: cộng thô 50.001.000 cho kết quả KHÁC
    const raw = computeRiskXray([
      { assetClass: "securities", amount: 50_000_000 },
      { assetClass: "crypto", amount: 1000 },
    ]);
    expect(body.byFactor).not.toEqual(raw.byFactor);
  });
});
