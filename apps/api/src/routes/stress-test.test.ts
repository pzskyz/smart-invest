// Test route GET /api/stress-test (B3-N27 — G3) — DB si_test + auth thật +
// seed gri_daily.csv tạm (scenario từ component thật).
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../index.js";
import { hashPassword } from "../auth.js";
import { createDb } from "../db/repo.js";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { uniqueTestDbName } from "../test-db.js";
import { computeStressTest, loadCsv } from "@smart-invest/backtest";
import { latestUsdVndRate } from "./portfolio-summary.js";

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
const REAL_DATA = join(__dirname, "../../../../research/data"); // CHỈ ĐỌC (copy vnindex)
let tmpData = "";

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

  // Thư mục dữ liệu TẠM: fixture gri_daily.csv + bản SAO (chỉ đọc nguồn) của vnindex.csv.
  // KHÔNG ghi vào research/data thật (sự cố 03/12: test ghi đè file thật rồi cron chấm trên fixture).
  tmpData = await fs.mkdtemp(join(tmpdir(), "si-stress-"));
  await fs.copyFile(join(REAL_DATA, "vnindex.csv"), join(tmpData, "vnindex.csv"));
  await fs.copyFile(join(REAL_DATA, "usdvnd.csv"), join(tmpData, "usdvnd.csv")); // tỷ giá cho quy đổi USD
  // Component market 50 → stress lên 70 → Δ20; dữ liệu tạm cho route
  await fs.writeFile(
    join(tmpData, "gri_daily.csv"),
    "date,gri,market_component,macro_component,sentiment_component\n" +
      "2026-10-28,49.8,19.07,18.24,0.5\n2026-11-06,60.49,32.36,15.63,0.5\n",
    "utf-8",
  );

  app = buildApp(created.db, { dataDir: tmpData });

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
}, 30_000);

afterAll(async () => {
  await app.close();
  await pool.end();
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.end();
  await fs.rm(tmpData, { recursive: true, force: true });
  delete process.env.APP_TOKEN_SECRET;
}, 30_000);

describe("GET /api/stress-test (B3-N27 — G3)", () => {
  it("thiếu userId → dùng token; userId khác token → 403; không token → 401 (auth middleware)", async () => {
    const noUser = await app.inject({
      method: "GET",
      url: "/api/stress-test",
      headers: { authorization: `Bearer ${token}` },
    });
    // si-P0-idor: thiếu userId → dùng user của token (200); userId KHÁC token → 403
    expect(noUser.statusCode).toBe(200);
    const otherUser = await app.inject({
      method: "GET",
      url: "/api/stress-test?userId=00000000-0000-4000-8000-000000000009",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(otherUser.statusCode).toBe(403);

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
    // si-P0-idor: dữ liệu rỗng phải thử bằng CHÍNH user rỗng (token đó), không dùng userId lạ
    await pool.query("INSERT INTO app_user (username, password_hash) VALUES ('stressempty', $1)", [hashPassword("stressempty-pass-123")]);
    const emptyLogin = await app.inject({ method: "POST", url: "/api/auth/login", payload: { username: "stressempty", password: "stressempty-pass-123" } });
    const emptyToken = (emptyLogin.json() as { token: string }).token;
    const res = await app.inject({
      method: "GET",
      url: "/api/stress-test",
      headers: { authorization: `Bearer ${emptyToken}` },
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

// ── si-correctness-sweep: khoản USD quy đổi theo tỷ giá (không cộng thô như VND) ──
describe("GET /api/stress-test — quy đổi VND theo asset_item.currency", () => {
  it("số stress = engine chạy trên giá trị ĐÃ quy đổi (CK VND 50tr + crypto 1.000 USD × tỷ giá)", async () => {
    const u = await pool.query("INSERT INTO app_user (username, password_hash) VALUES ('stressfx', $1) RETURNING id", [hashPassword("stress-fx-pass-123")]);
    const uid = (u.rows[0] as { id: string }).id;
    const g = await pool.query("INSERT INTO asset_group (user_id, name) VALUES ($1, 'FX') RETURNING id", [uid]);
    const gid = (g.rows[0] as { id: number }).id;
    const add = async (cls: string, name: string, cur: string, qty: number, price: number) => {
      const it = await pool.query(
        "INSERT INTO asset_item (class_id, group_id, name, currency) VALUES ((SELECT id FROM asset_class WHERE code = $1), $2, $3, $4) RETURNING id",
        [cls, gid, name, cur],
      );
      await pool.query('INSERT INTO "transaction" (item_id, type, qty, price, fee, date) VALUES ($1, \'buy\', $2, $3, \'0\', \'2025-01-10\')', [(it.rows[0] as { id: number }).id, String(qty), String(price)]);
    };
    await add("securities", "CK VND", "VND", 1000, 50_000);
    await add("crypto", "Crypto USD", "USD", 1, 1000);
    const fx = await latestUsdVndRate(tmpData);
    expect(fx).not.toBeNull();

    // si-P0-idor: đọc dữ liệu uid bằng token CỦA uid
    const fxLogin = await app.inject({ method: "POST", url: "/api/auth/login", payload: { username: "stressfx", password: "stress-fx-pass-123" } });
    const fxToken = (fxLogin.json() as { token: string }).token;
    const res = await app.inject({ method: "GET", url: `/api/stress-test?userId=${uid}`, headers: { authorization: `Bearer ${fxToken}` } });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { scenarios: unknown; pillarScores: { market: number; macro: number; sentiment: number }; valuationBasis: string; valuationBasisLabel: string; warnings: unknown[]; unpriced: unknown[] };

    const vnindex = await loadCsv(join(tmpData, "vnindex.csv"));
    const series = new Map([["VNINDEX", vnindex]]);
    const expected = computeStressTest([{ assetClass: "securities", amount: 50_000_000 }, { assetClass: "crypto", amount: 1000 * fx!.rate }], body.pillarScores, series);
    const rawSum = computeStressTest([{ assetClass: "securities", amount: 50_000_000 }, { assetClass: "crypto", amount: 1000 }], body.pillarScores, series);
    const viaJson = (x: unknown) => JSON.parse(JSON.stringify(x)) as unknown; // response đi qua JSON (-0 → 0)
    expect(body.scenarios).toEqual(viaJson(expected.scenarios));
    expect(body.scenarios).not.toEqual(viaJson(rawSum.scenarios)); // cộng thô cho số khác
    expect(body.valuationBasis).toBe("net_invested");
    expect(body.valuationBasisLabel).toContain("chưa theo giá thị trường");
    expect(body.warnings).toEqual([]);
    expect(body.unpriced).toEqual([]);
  });
});
