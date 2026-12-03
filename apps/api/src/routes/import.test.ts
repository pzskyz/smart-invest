// Test route import preview/commit (B3-N30 — I1 p2) — DB si_test + auth thật.
// Fixtures tự tạo (KHÔNG dùng data user thật) — SSI format B3-N29.
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../index.js";
import { hashPassword } from "../auth.js";
import { createDb } from "../db/repo.js";
import { uniqueTestDbName } from "../test-db.js";

const HOST = "127.0.0.1:5533";
const CREDENTIALS = "si:si_local_dev";
const TEST_DB = uniqueTestDbName();
const ADMIN_URL = `postgresql://${CREDENTIALS}@${HOST}/postgres`;
const TEST_URL = `postgresql://${CREDENTIALS}@${HOST}/${TEST_DB}`;
const SECRET = "test-secret-for-b3n30-import-1234";

let adminPool: Pool;
let pool: Pool;
let app: Awaited<ReturnType<typeof buildApp>>;

const USERNAME = "importadmin";
const PASSWORD = "import-pass-123";
let token = "";
let userId = "";
let groupId = 0;

const SSI_OK = `Ngày giao dịch,Lệnh,Mã CP,Giá,Khối lượng khớ,Phí giao dịch
01/02/2024,Khớp lệnh mua,VCB,88000,100,5000
05/02/2024,Khớp lệnh bán,VCB,92000,50,3000
10/02/2024,Cổ tức tiền,VCB,2000,,0`;

const SSI_MOSTLY_BAD = `Ngày giao dịch,Lệnh,Mã CP,Giá,Khối lượng khớ,Phí giao dịch
01/02/2024,Khớp lệnh mua,VCB,88000,100,5000
31/02/2024,Khớp lệnh mua,VCB,88000,100,5000
02/02/2024,Lệnh lạ hoàn toàn,VCB,88000,100,0
03/02/2024,Khớp lệnh mua,VCB,không-số,100,0`;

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
    `INSERT INTO asset_group (user_id, name) VALUES ($1, 'Import suite') RETURNING id`,
    [userId],
  );
  groupId = (groupRes.rows[0] as { id: number }).id;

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

const auth = (): { authorization: string } => ({ authorization: `Bearer ${token}` });

describe("POST /api/import/preview (B3-N30)", () => {
  it("source lạ → 400; csv thiếu → 400", async () => {
    const badSource = await app.inject({
      method: "POST",
      url: "/api/import/preview",
      payload: { source: "shinhan", csv: SSI_OK },
      headers: auth(),
    });
    expect(badSource.statusCode).toBe(400);

    const noCsv = await app.inject({
      method: "POST",
      url: "/api/import/preview",
      payload: { source: "ssi" },
      headers: auth(),
    });
    expect(noCsv.statusCode).toBe(400);
  });

  it("preview parse OK — KHÔNG ghi DB (transaction table rỗng sau preview)", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/import/preview",
      payload: { source: "ssi", csv: SSI_OK },
      headers: auth(),
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      preview: Array<{ type: string; date: string; qty: number }>;
      errors: unknown[];
      meta: { source: string };
      disclaimer: string;
    };
    expect(body.preview).toHaveLength(3);
    expect(body.preview[0].type).toBe("buy");
    expect(body.errors).toHaveLength(0);
    expect(body.meta.source).toBe("ssi");
    expect(body.disclaimer).toContain("Import");

    // KHÔNG ghi DB (AC1)
    const txCheck = await pool.query(`SELECT COUNT(*)::int AS n FROM "transaction"`);
    expect((txCheck.rows[0] as { n: number }).n).toBe(0);
  });
});

describe("POST /api/import/commit (B3-N30)", () => {
  it("groupId không thuộc userId → 404 (không ghi chéo user)", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/import/commit",
      payload: { source: "ssi", csv: SSI_OK, userId, groupId: 999999 },
      headers: auth(),
    });
    expect(res.statusCode).toBe(404);
  });

  it("lỗi >50% dòng → 400 không import nửa vời", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/import/commit",
      payload: { source: "ssi", csv: SSI_MOSTLY_BAD, userId, groupId },
      headers: auth(),
    });
    expect(res.statusCode).toBe(400);
    const body = res.json() as { error: string };
    expect(body.error).toContain("50%");

    const txCheck = await pool.query(`SELECT COUNT(*)::int AS n FROM "transaction"`);
    expect((txCheck.rows[0] as { n: number }).n).toBe(0);
  });

  it("AC2: commit hợp lệ → imported 3 + item tạo + all-or-nothing", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/import/commit",
      payload: { source: "ssi", csv: SSI_OK, userId, groupId },
      headers: auth(),
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { imported: number; skipped: number; errorLines: number };
    expect(body.imported).toBe(3);
    expect(body.skipped).toBe(0);
    expect(body.errorLines).toBe(0); // web hiển thị "Lỗi dòng" — trường phải có

    // Item VCB được tạo trong group
    const itemCheck = await pool.query(
      `SELECT name FROM asset_item WHERE group_id = $1`,
      [groupId],
    );
    expect((itemCheck.rows as Array<{ name: string }>).some((r) => r.name === "VCB")).toBe(true);

    // 3 transactions ghi DB
    const txCheck = await pool.query(`SELECT COUNT(*)::int AS n FROM "transaction"`);
    expect((txCheck.rows[0] as { n: number }).n).toBe(3);
  });

  it("commit lần 2 — item VCB tái sử dụng (không tạo trùng)", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/import/commit",
      payload: { source: "ssi", csv: SSI_OK, userId, groupId },
      headers: auth(),
    });
    expect(res.statusCode).toBe(200);
    const itemCheck = await pool.query(
      `SELECT COUNT(*)::int AS n FROM asset_item WHERE group_id = $1`,
      [groupId],
    );
    expect((itemCheck.rows[0] as { n: number }).n).toBe(1); // chỉ 1 item VCB
  });
});
