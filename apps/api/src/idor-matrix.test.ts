// si-P0-idor — MA TRẬN IDOR: token của user B gọi MỌI route đã đăng ký với định danh dữ liệu của
// user A → không route nào trả dữ liệu A hay sửa/xoá được dữ liệu A. Route mới thêm mà chưa
// phân loại trong ma trận → test "phủ hết route" đỏ.
import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp, registeredRoutes } from "./index.js";
import { hashPassword } from "./auth.js";
import { createDb } from "./db/repo.js";
import { uniqueTestDbName } from "./test-db.js";

const HOST = "127.0.0.1:5533";
const CREDENTIALS = "si:si_local_dev";
const TEST_DB = uniqueTestDbName();
const ADMIN_URL = `postgresql://${CREDENTIALS}@${HOST}/postgres`;
const TEST_URL = `postgresql://${CREDENTIALS}@${HOST}/${TEST_DB}`;
const MARK = "BI-MAT-CUA-A";

let adminPool: Pool;
let pool: Pool;
let app: ReturnType<typeof buildApp>;
let tmpData = "";
let tokenB = "";
const A = { userId: "", groupId: 0, itemId: 0, txId: 0 };

type Ctx = typeof A;
type Probe = { method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; url: (a: Ctx) => string; payload?: (a: Ctx) => unknown };
/** scoped: phải bị từ chối (403/404). self: chỉ thao tác trên dữ liệu của chính token — kiểm không lộ dấu A.
 *  public: không chứa dữ liệu người dùng. skip: không gọi trong test (lý do ghi kèm). */
type Spec =
  | { kind: "scoped"; probe: Probe }
  | { kind: "self"; probe: Probe }
  | { kind: "public" }
  | { kind: "skip"; why: string };

const MATRIX: Record<string, Spec> = {
  "GET /health": { kind: "public" },
  "POST /api/auth/login": { kind: "public" },
  "POST /api/auth/register": { kind: "public" },
  "GET /api/asset-classes": { kind: "public" },
  "POST /api/backtest/run": { kind: "public" },
  "POST /api/goal-plan/run": { kind: "public" },
  "GET /api/gri/current": { kind: "public" },
  "GET /api/gri/history": { kind: "public" },
  "POST /api/weekly-digest": { kind: "public" },
  "GET /api/investor-profile/questions": { kind: "public" },
  // Dữ liệu tham chiếu chung (không theo user), cần đăng nhập như mọi route /api.
  "GET /api/investment-products": { kind: "public" },
  "POST /api/import/preview": { kind: "public" },
  "POST /api/price-snapshots": { kind: "public" },
  "GET /api/price-snapshots": { kind: "public" },
  "GET /api/quote/:symbol": { kind: "skip", why: "gọi mạng giá thị trường, không có dữ liệu người dùng" },
  "DELETE /api/me": { kind: "skip", why: "xoá CHÍNH tài khoản của token + bắt buộc mật khẩu (me.test.ts)" },

  "POST /api/asset-groups": { kind: "scoped", probe: { method: "POST", url: () => "/api/asset-groups", payload: (a) => ({ userId: a.userId, name: "chen" }) } },
  "GET /api/asset-groups": { kind: "scoped", probe: { method: "GET", url: (a) => `/api/asset-groups?userId=${a.userId}` } },
  // ensure chỉ tạo nhóm cho CHÍNH token (không nhận groupId/userId của A) → không lộ dữ liệu A.
  "POST /api/asset-groups/ensure": { kind: "self", probe: { method: "POST", url: () => "/api/asset-groups/ensure" } },
  "DELETE /api/asset-groups/:id": { kind: "scoped", probe: { method: "DELETE", url: (a) => `/api/asset-groups/${a.groupId}` } },
  "POST /api/asset-items": { kind: "scoped", probe: { method: "POST", url: () => "/api/asset-items", payload: (a) => ({ groupId: a.groupId, assetClassCode: "cash", name: "chen" }) } },
  "POST /api/asset-items/quick": { kind: "scoped", probe: { method: "POST", url: () => "/api/asset-items/quick", payload: (a) => ({ groupId: a.groupId, assetClassCode: "cash", name: "chen", qty: "1", price: "1" }) } },
  "GET /api/asset-items": { kind: "scoped", probe: { method: "GET", url: (a) => `/api/asset-items?userId=${a.userId}` } },
  "GET /api/asset-items/:id": { kind: "scoped", probe: { method: "GET", url: (a) => `/api/asset-items/${a.itemId}` } },
  "PATCH /api/asset-items/:id": { kind: "scoped", probe: { method: "PATCH", url: (a) => `/api/asset-items/${a.itemId}`, payload: () => ({ name: "bi-sua" }) } },
  "DELETE /api/asset-items/:id": { kind: "scoped", probe: { method: "DELETE", url: (a) => `/api/asset-items/${a.itemId}` } },
  "POST /api/asset-items/:id/transactions": { kind: "scoped", probe: { method: "POST", url: (a) => `/api/asset-items/${a.itemId}/transactions`, payload: () => ({ type: "buy", qty: "1", price: "1" }) } },
  "GET /api/asset-items/:id/transactions": { kind: "scoped", probe: { method: "GET", url: (a) => `/api/asset-items/${a.itemId}/transactions` } },
  "PATCH /api/transactions/:id": { kind: "scoped", probe: { method: "PATCH", url: (a) => `/api/transactions/${a.txId}`, payload: () => ({ note: "bi-sua" }) } },
  "DELETE /api/transactions/:id": { kind: "scoped", probe: { method: "DELETE", url: (a) => `/api/transactions/${a.txId}` } },
  "POST /api/import/commit": { kind: "scoped", probe: { method: "POST", url: () => "/api/import/commit", payload: (a) => ({ groupId: a.groupId, source: "template", csv: "x" }) /* không gửi userId → kiểm group thuộc token */ } },
  "GET /api/portfolio/summary": { kind: "scoped", probe: { method: "GET", url: (a) => `/api/portfolio/summary?userId=${a.userId}` } },
  "GET /api/risk-xray": { kind: "scoped", probe: { method: "GET", url: (a) => `/api/risk-xray?userId=${a.userId}` } },
  "GET /api/stress-test": { kind: "scoped", probe: { method: "GET", url: (a) => `/api/stress-test?userId=${a.userId}` } },
  "GET /api/tax-report": { kind: "scoped", probe: { method: "GET", url: (a) => `/api/tax-report?userId=${a.userId}` } },
  "GET /api/savings-compare": { kind: "scoped", probe: { method: "GET", url: (a) => `/api/savings-compare?userId=${a.userId}` } },
  "GET /api/valuation-reminders": { kind: "scoped", probe: { method: "GET", url: (a) => `/api/valuation-reminders?userId=${a.userId}` } },
  "GET /api/life-stage": { kind: "scoped", probe: { method: "GET", url: (a) => `/api/life-stage?userId=${a.userId}&age=30` } },

  "GET /api/investor-profile": { kind: "self", probe: { method: "GET", url: (a) => `/api/investor-profile?userId=${a.userId}` } },
  "PUT /api/investor-profile": { kind: "self", probe: { method: "PUT", url: (a) => `/api/investor-profile?userId=${a.userId}`, payload: () => ({}) } },
  "DELETE /api/investor-profile": { kind: "self", probe: { method: "DELETE", url: (a) => `/api/investor-profile?userId=${a.userId}` } },
  "GET /api/my-allocation": { kind: "self", probe: { method: "GET", url: (a) => `/api/my-allocation?userId=${a.userId}` } },
  "GET /api/my-allocation/gap": { kind: "self", probe: { method: "GET", url: (a) => `/api/my-allocation/gap?userId=${a.userId}` } },
  "GET /api/channel-fit": { kind: "self", probe: { method: "GET", url: (a) => `/api/channel-fit?userId=${a.userId}` } },
  "POST /api/me/password": { kind: "self", probe: { method: "POST", url: () => "/api/me/password", payload: () => ({ currentPassword: "sai-mat-khau-hien-tai", newPassword: "mat-khau-moi-12345" }) } },
  "GET /api/watchlist": { kind: "self", probe: { method: "GET", url: () => "/api/watchlist" } },
  "PUT /api/watchlist/:symbol": { kind: "self", probe: { method: "PUT", url: () => "/api/watchlist/FPT", payload: () => ({}) } },
  "DELETE /api/watchlist/:symbol": { kind: "self", probe: { method: "DELETE", url: () => "/api/watchlist/FPT" } },
  "GET /api/stock/:symbol": { kind: "self", probe: { method: "GET", url: () => "/api/stock/FPT" } },
  "GET /api/stock-screen": { kind: "self", probe: { method: "GET", url: (a) => `/api/stock-screen?userId=${a.userId}` } },
  "POST /api/portfolio/refresh-prices": { kind: "self", probe: { method: "POST", url: () => "/api/portfolio/refresh-prices", payload: () => ({}) } },
  "GET /api/me/audit": { kind: "self", probe: { method: "GET", url: (a) => `/api/me/audit?userId=${a.userId}` } },
  "GET /api/me/export": { kind: "self", probe: { method: "GET", url: (a) => `/api/me/export?userId=${a.userId}` } },
};

async function snapshotA(): Promise<string> {
  const r = await pool.query(
    `SELECT ag.id gid, ag.name gname, ai.id iid, ai.name iname, t.id tid, t.qty, t.note,
            (SELECT count(*) FROM asset_group WHERE user_id = $1) ngroups,
            (SELECT count(*) FROM asset_item ai2 JOIN asset_group g2 ON g2.id = ai2.group_id WHERE g2.user_id = $1) nitems,
            (SELECT count(*) FROM "transaction" t2 JOIN asset_item i2 ON i2.id = t2.item_id JOIN asset_group g3 ON g3.id = i2.group_id WHERE g3.user_id = $1) ntx,
            (SELECT count(*) FROM investor_profile WHERE user_id = $1) nprofile
       FROM asset_group ag JOIN asset_item ai ON ai.group_id = ag.id JOIN "transaction" t ON t.item_id = ai.id
      WHERE ag.user_id = $1 ORDER BY t.id`,
    [A.userId],
  );
  return JSON.stringify(r.rows);
}

beforeAll(async () => {
  process.env.APP_TOKEN_SECRET = "test-secret-idor-matrix-123456";
  adminPool = new Pool({ connectionString: ADMIN_URL });
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.query(`CREATE DATABASE ${TEST_DB}`);
  const created = createDb(TEST_URL);
  pool = created.pool;
  await migrate(created.db, { migrationsFolder: "./drizzle" });
  tmpData = await fs.mkdtemp(join(tmpdir(), "si-idor-"));

  const mk = async (u: string) =>
    ((await pool.query("INSERT INTO app_user (username, password_hash) VALUES ($1, $2) RETURNING id", [u, hashPassword("idor-pass-123")])).rows[0] as { id: string }).id;
  A.userId = await mk("idor-a");
  await mk("idor-b");
  A.groupId = ((await pool.query("INSERT INTO asset_group (user_id, name) VALUES ($1, $2) RETURNING id", [A.userId, MARK])).rows[0] as { id: number }).id;
  A.itemId = ((await pool.query("INSERT INTO asset_item (class_id, group_id, name) VALUES ((SELECT id FROM asset_class WHERE code = 'cash'), $1, $2) RETURNING id", [A.groupId, MARK])).rows[0] as { id: number }).id;
  A.txId = ((await pool.query(`INSERT INTO "transaction" (item_id, type, qty, price, fee, date, note) VALUES ($1, 'deposit', '7', '1000', '0', '2025-01-10', $2) RETURNING id`, [A.itemId, MARK])).rows[0] as { id: number }).id;

  app = buildApp(created.db, { dataDir: tmpData });
  await app.ready();
  const login = async (u: string) => ((await app.inject({ method: "POST", url: "/api/auth/login", payload: { username: u, password: "idor-pass-123" } })).json() as { token: string }).token;
  const tokenA = await login("idor-a");
  tokenB = await login("idor-b");
  // A có hồ sơ nhà đầu tư (để kiểm route "self" không trả hồ sơ A)
  const q = (await app.inject({ method: "GET", url: "/api/investor-profile/questions", headers: { authorization: `Bearer ${tokenA}` } })).json() as { questions: Array<{ id: string; options: Array<{ id: string }> }> };
  const answers = Object.fromEntries(q.questions.map((x) => [x.id, x.options[0].id]));
  const put = await app.inject({ method: "PUT", url: "/api/investor-profile", headers: { authorization: `Bearer ${tokenA}` }, payload: { answers } });
  expect(put.statusCode).toBe(200);
}, 60_000);

afterAll(async () => {
  await app.close();
  await pool.end();
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.end();
  await fs.rm(tmpData, { recursive: true, force: true });
  delete process.env.APP_TOKEN_SECRET;
}, 30_000);

describe("si-P0-idor — ma trận IDOR (token B × định danh dữ liệu A)", () => {
  it("ma trận phủ MỌI route đã đăng ký (route mới phải được phân loại)", () => {
    const routes = [...new Set(registeredRoutes.get(app) ?? [])].sort();
    expect(routes.length).toBeGreaterThan(30);
    const missing = routes.filter((r) => !(r in MATRIX));
    const stale = Object.keys(MATRIX).filter((k) => !routes.includes(k));
    expect({ missing, stale }).toEqual({ missing: [], stale: [] });
  });

  it("route scoped: token B với định danh A → 403/404, không lộ dấu dữ liệu A", async () => {
    const before = await snapshotA();
    expect(before).toContain(MARK);
    const leaks: string[] = [];
    for (const [key, spec] of Object.entries(MATRIX)) {
      if (spec.kind !== "scoped") continue;
      const p = spec.probe;
      const res = await app.inject({ method: p.method, url: p.url(A), headers: { authorization: `Bearer ${tokenB}` }, ...(p.payload ? { payload: p.payload(A) as object } : {}) });
      if (![403, 404].includes(res.statusCode) || res.body.includes(MARK)) leaks.push(`${key} → ${res.statusCode}`);
    }
    expect(leaks).toEqual([]);
    expect(await snapshotA()).toBe(before); // dữ liệu A còn nguyên
  });

  it("route self (theo token): token B không bao giờ thấy/sửa dữ liệu A", async () => {
    const before = await snapshotA();
    const leaks: string[] = [];
    for (const [key, spec] of Object.entries(MATRIX)) {
      if (spec.kind !== "self") continue;
      const p = spec.probe;
      const res = await app.inject({ method: p.method, url: p.url(A), headers: { authorization: `Bearer ${tokenB}` }, ...(p.payload ? { payload: p.payload(A) as object } : {}) });
      if (res.body.includes(MARK) || res.body.includes(A.userId)) leaks.push(`${key} → ${res.statusCode}`);
    }
    expect(leaks).toEqual([]);
    expect(await snapshotA()).toBe(before); // hồ sơ A vẫn còn (DELETE của B chỉ xoá hồ sơ B)
    expect(before).toContain('"nprofile":"1"');
  });
});
