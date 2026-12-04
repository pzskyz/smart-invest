/**
 * si-assets-1 (D1) — nhóm tài sản ĐỊNH SẴN.
 *
 * Kiểm: ensure idempotent, thứ tự hiển thị, nhóm cũ giữ nguyên (và được nhận khi
 * trùng tên), tài sản tự vào nhóm theo loại, GET /api/asset-groups KHÔNG tự tạo.
 * Chạy trên DB test riêng (tạo → migrate → test → xoá).
 */
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PRESET_ASSET_GROUPS } from "@smart-invest/shared";
import { buildApp } from "../index.js";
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

const userId = crypto.randomUUID();

type GroupRow = { id: number; name: string; classCode: string | null };

beforeAll(async () => {
  process.env.AUTH_DISABLED = "1"; // suite không token (prod không set)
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

const ensure = async (uid = userId) =>
  (await app.inject({ method: "POST", url: "/api/asset-groups/ensure", payload: { userId: uid } })).json() as GroupRow[];

describe("POST /api/asset-groups/ensure", () => {
  it("tạo đủ bộ nhóm định sẵn, đúng thứ tự, classCode khớp loại tài sản", async () => {
    const groups = await ensure();
    expect(groups.map((g) => g.name)).toEqual(PRESET_ASSET_GROUPS.map((p) => p.name));
    expect(groups.map((g) => g.classCode)).toEqual(PRESET_ASSET_GROUPS.map((p) => p.classCode));
  });

  it("idempotent: gọi lần 2 không tạo thêm nhóm, id giữ nguyên", async () => {
    const first = await ensure();
    const second = await ensure();
    expect(second).toHaveLength(first.length);
    expect(second.map((g) => g.id)).toEqual(first.map((g) => g.id));
  });

  it("nhóm tự tạo từ trước (classCode NULL) giữ nguyên và nằm CUỐI danh sách", async () => {
    const uid = crypto.randomUUID();
    const legacy = await app.inject({ method: "POST", url: "/api/asset-groups", payload: { userId: uid, name: "Danh mục CK" } });
    expect(legacy.statusCode).toBe(201);

    const groups = await ensure(uid);
    expect(groups).toHaveLength(PRESET_ASSET_GROUPS.length + 1);
    const last = groups[groups.length - 1]!;
    expect(last).toMatchObject({ id: legacy.json().id, name: "Danh mục CK", classCode: null });
  });

  it("nhóm cũ trùng TÊN nhóm định sẵn → được nhận làm nhóm của loại đó (không nhân bản)", async () => {
    const uid = crypto.randomUUID();
    const legacy = await app.inject({ method: "POST", url: "/api/asset-groups", payload: { userId: uid, name: "Vàng" } });
    expect(legacy.statusCode).toBe(201);

    const groups = await ensure(uid);
    expect(groups).toHaveLength(PRESET_ASSET_GROUPS.length);
    expect(groups.find((g) => g.name === "Vàng")).toMatchObject({ id: legacy.json().id, classCode: "gold" });
  });

  it("thiếu userId (không token) → 400", async () => {
    const res = await app.inject({ method: "POST", url: "/api/asset-groups/ensure", payload: {} });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatch(/userId/i);
  });
});

describe("GET /api/asset-groups", () => {
  it("KHÔNG tự tạo nhóm (chỉ đọc) — user mới chưa ensure thì rỗng", async () => {
    const uid = crypto.randomUUID();
    const res = await app.inject({ method: "GET", url: `/api/asset-groups?userId=${uid}` });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual([]);
  });
});

describe("POST /api/asset-items/quick không gửi groupId", () => {
  it("tài sản tự vào nhóm định sẵn theo loại + tự tạo nhóm nếu chưa có", async () => {
    const uid = crypto.randomUUID();
    const res = await app.inject({
      method: "POST",
      url: "/api/asset-items/quick",
      payload: { userId: uid, assetClassCode: "gold", name: "Vàng SJC", qty: "1", price: "8000000" },
    });
    expect(res.statusCode).toBe(201);

    const groups = (await app.inject({ method: "GET", url: `/api/asset-groups?userId=${uid}` })).json() as GroupRow[];
    const gold = groups.find((g) => g.classCode === "gold");
    expect(gold?.name).toBe("Vàng");
    expect(res.json().groupId).toBe(gold?.id);
    expect(res.json().classId).toBeGreaterThan(0);
  });

  it("loại tài sản không tồn tại → 400", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/asset-items/quick",
      payload: { userId, assetClassCode: "khong-ton-tai", name: "x" },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatch(/asset class code/i);
  });

  it("vẫn nhận groupId như cũ (hành vi cũ không đổi)", async () => {
    const g = await app.inject({ method: "POST", url: "/api/asset-groups", payload: { userId, name: "Nhóm tự chọn" } });
    const res = await app.inject({
      method: "POST",
      url: "/api/asset-items/quick",
      payload: { groupId: g.json().id, assetClassCode: "cash", name: "Tiền mặt" },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().groupId).toBe(g.json().id);
  });
});
