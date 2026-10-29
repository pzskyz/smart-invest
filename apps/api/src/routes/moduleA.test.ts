import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../index.js";
import { createDb } from "../db/repo.js";

// Test tích hợp 12 endpoint Module A — chạy trên DB test riêng `si_test`:
// tạo từ container si-postgres, migrate, test, rồi XÓA DB (luật 0.10).
const HOST = "127.0.0.1:5533";
const CREDENTIALS = "si:si_local_dev";
const TEST_DB = "si_test";
const ADMIN_URL = `postgresql://${CREDENTIALS}@${HOST}/postgres`;
const TEST_URL = `postgresql://${CREDENTIALS}@${HOST}/${TEST_DB}`;

let adminPool: Pool;
let pool: Pool;
let app: Awaited<ReturnType<typeof buildApp>>;

const userId = crypto.randomUUID();

beforeAll(async () => {
  adminPool = new Pool({ connectionString: ADMIN_URL });
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.query(`CREATE DATABASE ${TEST_DB}`);
  const created = createDb(TEST_URL);
  pool = created.pool;
  await migrate(created.db, { migrationsFolder: "./drizzle" });
  app = buildApp(created.db);
}, 30_000);

afterAll(async () => {
  await app.close();
  await pool.end();
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.end();
}, 30_000);

describe("GET /api/asset-classes", () => {
  it("trả 10 asset class chuẩn", async () => {
    const res = await app.inject({ method: "GET", url: "/api/asset-classes" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toHaveLength(10);
  });
});

describe("asset-groups", () => {
  it("POST tạo group → 201; GET list về đúng user", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/asset-groups",
      payload: { userId, name: "Danh mục CK" },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().name).toBe("Danh mục CK");

    const list = await app.inject({
      method: "GET",
      url: `/api/asset-groups?userId=${userId}`,
    });
    expect(list.statusCode).toBe(200);
    expect(list.json()).toHaveLength(1);
  });

  it("POST body sai (thiếu name) → 400 + {error}", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/asset-groups",
      payload: { userId },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toHaveProperty("error");
    expect(res.json().error).toMatch(/name/i);
  });

  it("GET thiếu userId → 400", async () => {
    const res = await app.inject({ method: "GET", url: "/api/asset-groups" });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatch(/userId/i);
  });
});

describe("asset-items", () => {
  let groupId: number;
  beforeAll(async () => {
    const r = await app.inject({
      method: "POST",
      url: "/api/asset-groups",
      payload: { userId, name: "Item suite" },
    });
    groupId = r.json().id;
  });

  it("POST tạo item dùng assetClassCode → 201; GET chi tiết; PATCH; DELETE", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/api/asset-items",
      payload: {
        groupId,
        assetClassCode: "cash",
        name: "Sổ tiết kiệm VCB",
        currency: "VND",
        meta: { bank: "VCB" },
      },
    });
    expect(created.statusCode).toBe(201);
    const item = created.json();
    expect(item.name).toBe("Sổ tiết kiệm VCB");

    const detail = await app.inject({ method: "GET", url: `/api/asset-items/${item.id}` });
    expect(detail.statusCode).toBe(200);
    expect(detail.json().id).toBe(item.id);

    const list = await app.inject({
      method: "GET",
      url: `/api/asset-items?groupId=${groupId}`,
    });
    expect(list.statusCode).toBe(200);
    expect(list.json()).toHaveLength(1);

    const patched = await app.inject({
      method: "PATCH",
      url: `/api/asset-items/${item.id}`,
      payload: { valuationMode: "auto" },
    });
    expect(patched.statusCode).toBe(200);
    expect(patched.json().valuationMode).toBe("auto");

    const deleted = await app.inject({ method: "DELETE", url: `/api/asset-items/${item.id}` });
    expect(deleted.statusCode).toBe(204);
    const gone = await app.inject({ method: "GET", url: `/api/asset-items/${item.id}` });
    expect(gone.statusCode).toBe(404);
  });

  it("POST assetClassCode không tồn tại → 400", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/asset-items",
      payload: { groupId, assetClassCode: "khongco", name: "X" },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toContain("khongco");
  });

  it("POST body thiếu groupId → 400", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/asset-items",
      payload: { assetClassCode: "cash", name: "Y" },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatch(/groupId/i);
  });

  it("PATCH rỗng → 400 (phải có ≥1 trường)", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/api/asset-items",
      payload: { groupId, assetClassCode: "gold", name: "Vàng SJC" },
    });
    const res = await app.inject({
      method: "PATCH",
      url: `/api/asset-items/${created.json().id}`,
      payload: {},
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatch(/1 trường/i);
  });

  it("GET chi tiết id không tồn tại → 404", async () => {
    const res = await app.inject({ method: "GET", url: "/api/asset-items/9999999" });
    expect(res.statusCode).toBe(404);
  });
});

describe("asset-items/:id/transactions", () => {
  let itemId: number;

  beforeAll(async () => {
    const g = await app.inject({
      method: "POST",
      url: "/api/asset-groups",
      payload: { userId, name: "TX suite" },
    });
    const item = await app.inject({
      method: "POST",
      url: "/api/asset-items",
      payload: { groupId: g.json().id, assetClassCode: "securities", name: "VIC" },
    });
    itemId = item.json().id;
  });

  it("POST revaluation + buy → 201; GET list về 2 giao dịch theo date", async () => {
    const buy = await app.inject({
      method: "POST",
      url: `/api/asset-items/${itemId}/transactions`,
      payload: { type: "buy", qty: "100", price: "45000", fee: "15000" },
    });
    expect(buy.statusCode).toBe(201);
    expect(buy.json().type).toBe("buy");

    const reval = await app.inject({
      method: "POST",
      url: `/api/asset-items/${itemId}/transactions`,
      payload: { type: "revaluation", price: "52000" },
    });
    expect(reval.statusCode).toBe(201);
    expect(reval.json().type).toBe("revaluation");

    const list = await app.inject({
      method: "GET",
      url: `/api/asset-items/${itemId}/transactions`,
    });
    expect(list.statusCode).toBe(200);
    expect(list.json().map((t: { type: string }) => t.type)).toEqual(["buy", "revaluation"]);
  });

  it("POST type không hợp lệ → 400", async () => {
    const res = await app.inject({
      method: "POST",
      url: `/api/asset-items/${itemId}/transactions`,
      payload: { type: "hack" },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatch(/type/i);
  });

  it("POST vào item không tồn tại → 404", async () => {
    const res = await app.inject({
      method: "POST",
      url: `/api/asset-items/9999999/transactions`,
      payload: { type: "other" },
    });
    expect(res.statusCode).toBe(404);
  });
});

describe("price-snapshots", () => {
  it("POST → 201; GET list theo symbol, mới nhất lên đầu", async () => {
    const a = await app.inject({
      method: "POST",
      url: "/api/price-snapshots",
      payload: {
        symbol: "VIC",
        price: "52000",
        source: "test",
        capturedAt: "2026-10-20T08:00:00+07:00",
      },
    });
    expect(a.statusCode).toBe(201);

    const b = await app.inject({
      method: "POST",
      url: "/api/price-snapshots",
      payload: {
        symbol: "VIC",
        price: "53500",
        source: "test",
        capturedAt: "2026-10-21T08:00:00+07:00",
      },
    });
    expect(b.statusCode).toBe(201);

    const list = await app.inject({
      method: "GET",
      url: "/api/price-snapshots?symbol=VIC",
    });
    expect(list.statusCode).toBe(200);
    expect(list.json().map((s: { price: string }) => Number(s.price))).toEqual([53500, 52000]);
  });

  it("POST capturedAt sai định dạng → 400", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/price-snapshots",
      payload: { symbol: "VIC", price: "1", source: "x", capturedAt: "hôm qua" },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatch(/capturedAt/i);
  });

  it("GET thiếu symbol → 400", async () => {
    const res = await app.inject({ method: "GET", url: "/api/price-snapshots" });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatch(/symbol/i);
  });
});
