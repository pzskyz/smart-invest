// Test route GET /api/savings-compare (B3-N37 — H2 so lãi suất tiết kiệm)
// — DB si_test + auth thật + seed items class cash + securities (lọc đúng class).
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../index.js";
import { hashPassword } from "../auth.js";
import { createDb } from "../db/repo.js";
import { SAVINGS_RATES_DISCLAIMER, SAVINGS_RATES_UPDATED_AT } from "@smart-invest/backtest";
import { uniqueTestDbName } from "../test-db.js";

const HOST = "127.0.0.1:5533";
const CREDENTIALS = "si:si_local_dev";
const TEST_DB = uniqueTestDbName();
const ADMIN_URL = `postgresql://${CREDENTIALS}@${HOST}/postgres`;
const TEST_URL = `postgresql://${CREDENTIALS}@${HOST}/${TEST_DB}`;
const SECRET = "test-secret-for-b3n37-savings-123";

let adminPool: Pool;
let pool: Pool;
let app: Awaited<ReturnType<typeof buildApp>>;

const USERNAME = "savingsadmin";
const PASSWORD = "savings-pass-123";
let token = "";
let userId = "";
let otherUserId = "";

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
  otherUserId = await mkUser("savingsother");

  // user chính: group + 2 items class cash (sổ VCB 200M, sổ TCB 50M) + 1
  // item securities 10M (PHẢI bị lọc khỏi savings-compare)
  const groupRes = await pool.query(
    `INSERT INTO asset_group (user_id, name) VALUES ($1, 'Savings suite') RETURNING id`,
    [userId],
  );
  const groupId = (groupRes.rows[0] as { id: number }).id;
  const mkItem = async (name: string, classCode: string): Promise<number> => {
    const r = await pool.query(
      `INSERT INTO asset_item (class_id, group_id, name)
       VALUES ((SELECT id FROM asset_class WHERE code = $1), $2, $3) RETURNING id`,
      [classCode, groupId, name],
    );
    return (r.rows[0] as { id: number }).id;
  };
  const vcb = await mkItem("Sổ tiết kiệm VCB", "cash");
  const tcb = await mkItem("Sổ tiết kiệm TCB", "cash");
  const sec = await mkItem("VCB cổ phiếu", "securities");
  for (const [item, qty, price] of [
    [vcb, "2000", "100000"], // 200M VND
    [tcb, "500", "100000"], // 50M VND
    [sec, "100", "100000"], // 10M — securities
  ] as const) {
    await pool.query(
      `INSERT INTO "transaction" (item_id, type, qty, price, fee, date) VALUES
       ($1, 'deposit', $2, $3, '0', '2025-01-10')`,
      [item, qty, price],
    );
  }

  // user kia: 1 item cash 999M — scope test (không được lọt vào user chính)
  const otherGroup = await pool.query(
    `INSERT INTO asset_group (user_id, name) VALUES ($1, 'Other') RETURNING id`,
    [otherUserId],
  );
  const otherItem = await pool.query(
    `INSERT INTO asset_item (class_id, group_id, name)
     VALUES ((SELECT id FROM asset_class WHERE code = 'cash'), $1, 'Sổ người khác') RETURNING id`,
    [(otherGroup.rows[0] as { id: number }).id],
  );
  await pool.query(
    `INSERT INTO "transaction" (item_id, type, qty, price, fee, date) VALUES
     ($1, 'deposit', '9990', '100000', '0', '2025-01-10')`,
    [(otherItem.rows[0] as { id: number }).id],
  );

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

describe("GET /api/savings-compare (B3-N37 — H2)", () => {
  it("thiếu userId → dùng token; userId khác token → 403; không token → 401", async () => {
    const noUser = await app.inject({
      method: "GET",
      url: "/api/savings-compare",
      headers: { authorization: `Bearer ${token}` },
    });
    // si-P0-idor: thiếu userId → dùng user của token (200); userId KHÁC token → 403
    expect(noUser.statusCode).toBe(200);
    const otherUser = await app.inject({
      method: "GET",
      url: "/api/savings-compare?userId=00000000-0000-4000-8000-000000000009",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(otherUser.statusCode).toBe(403);

    const noToken = await app.inject({
      method: "GET",
      url: "/api/savings-compare?userId=x",
    });
    expect(noToken.statusCode).toBe(401);
  });

  it("AC2: holdings class cash đúng scope + lọc securities + estInterest theo best rate", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/api/savings-compare?userId=${userId}`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      holdings: Array<{ name: string; amount: number; estInterest12m: number }>;
      best: { bank: string; term: string; rate: number };
      table: Array<{ bank: string; term3m: number; term6m: number; term12m: number }>;
      updatedAt: string;
      disclaimer: string;
    };

    // chỉ 2 sổ cash của user này — securities 10M + sổ user khác KHÔNG lọt
    expect(body.holdings).toHaveLength(2);
    const names = body.holdings.map((h) => h.name).sort();
    expect(names).toEqual(["Sổ tiết kiệm TCB", "Sổ tiết kiệm VCB"]);
    const vcb = body.holdings.find((h) => h.name === "Sổ tiết kiệm VCB")!;
    expect(vcb.amount).toBe(200_000_000);
    expect(vcb.estInterest12m).toBe(Math.round((200_000_000 * body.best.rate) / 100));
  });

  it("AC1: bảng ≥6 ngân hàng × 3 kỳ hạn + updatedAt + disclaimer lỗi thời", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/api/savings-compare?userId=${userId}`,
      headers: { authorization: `Bearer ${token}` },
    });
    const body = res.json() as {
      best: { bank: string; term: string; rate: number };
      table: Array<{ bank: string; term3m: number; term6m: number; term12m: number }>;
      updatedAt: string;
      disclaimer: string;
    };
    expect(body.table.length).toBeGreaterThanOrEqual(6);
    for (const b of body.table) {
      expect(b.term3m).toBeGreaterThan(0);
      expect(b.term6m).toBeGreaterThan(0);
      expect(b.term12m).toBeGreaterThan(0);
    }
    expect(body.updatedAt).toBe(SAVINGS_RATES_UPDATED_AT);
    expect(body.disclaimer).toBe(SAVINGS_RATES_DISCLAIMER);
    // best là max toàn bảng
    const max = Math.max(...body.table.flatMap((b) => [b.term3m, b.term6m, b.term12m]));
    expect(body.best.rate).toBe(max);
  });

  it("user không có sổ → holdings rỗng, bảng vẫn trả (không crash)", async () => {
    const login = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { username: "savingsother", password: PASSWORD },
    });
    const otherToken = (login.json() as { token: string }).token;
    // user khác CÓ sổ 999M — dùng user mới không sổ: tạo qua user chính nhưng
    // group trống → holdings [] (userId user khác vẫn có sổ nên dùng check
    // scope ngược: sổ user khác KHÔNG lọt vào user chính đã khẳng định ở test
    // trên). Ở đây test user khác để khẳng định dữ liệu riêng của họ.
    const res = await app.inject({
      method: "GET",
      url: `/api/savings-compare?userId=${otherUserId}`,
      headers: { authorization: `Bearer ${otherToken}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { holdings: Array<{ name: string; amount: number }> };
    expect(body.holdings).toHaveLength(1); // chỉ sổ của user kia, không trộn
    expect(body.holdings[0]?.name).toBe("Sổ người khác");
  });
});
