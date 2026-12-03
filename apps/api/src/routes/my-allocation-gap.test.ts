// Test J4 — GET /api/my-allocation/gap: auth, 404 chưa hồ sơ, trạng thái rỗng, số đúng theo
// B3-N32, ngoài phạm vi/nợ/unpriced, scope user, nghiêng GRI bật/tắt, deny-list.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { MyAllocationGapResponseSchema } from "@smart-invest/shared";
import { INVESTOR_QUESTIONS } from "@smart-invest/backtest";
import { buildApp } from "../index.js";
import { hashPassword } from "../auth.js";
import { createDb } from "../db/repo.js";
import { uniqueTestDbName } from "../test-db.js";
import type { GriSnapshot } from "./gri.js";

const HOST = "127.0.0.1:5533";
const CREDENTIALS = "si:si_local_dev";
const TEST_DB = uniqueTestDbName();
const ADMIN_URL = `postgresql://${CREDENTIALS}@${HOST}/postgres`;
const TEST_URL = `postgresql://${CREDENTIALS}@${HOST}/${TEST_DB}`;

let adminPool: Pool;
let pool: Pool;
let app: Awaited<ReturnType<typeof buildApp>>;

let griValue: number | null = 20;
const griSnapshot = async (): Promise<GriSnapshot> =>
  griValue === null
    ? { gri: null, ts: null }
    : { gri: griValue, ts: "2026-12-02T00:00:00Z", date: "2026-12-02", stale: false };

interface TestUser {
  id: string;
  token: string;
}
let userA: TestUser;
let userB: TestUser;
let userC: TestUser;
let userD: TestUser;

async function createUser(username: string): Promise<TestUser> {
  const res = await pool.query(
    "INSERT INTO app_user (username, password_hash) VALUES ($1, $2) RETURNING id",
    [username, hashPassword("pw-j4-123")],
  );
  const id = (res.rows[0] as { id: string }).id;
  const login = await app.inject({ method: "POST", url: "/api/auth/login", payload: { username, password: "pw-j4-123" } });
  expect(login.statusCode).toBe(200);
  return { id, token: (login.json() as { token: string }).token };
}

/** Tạo item thuộc class với 1 giao dịch mua qty×price. */
async function addItem(userId: string, classCode: string, name: string, qty: number, price: number, currency = "VND"): Promise<void> {
  let g = await pool.query("SELECT id FROM asset_group WHERE user_id = $1 LIMIT 1", [userId]);
  if (g.rows.length === 0) g = await pool.query("INSERT INTO asset_group (user_id, name) VALUES ($1, 'J4 suite') RETURNING id", [userId]);
  const groupId = (g.rows[0] as { id: number }).id;
  const it = await pool.query(
    "INSERT INTO asset_item (class_id, group_id, name, currency) VALUES ((SELECT id FROM asset_class WHERE code = $1), $2, $3, $4) RETURNING id",
    [classCode, groupId, name, currency],
  );
  await pool.query(
    'INSERT INTO "transaction" (item_id, type, qty, price, fee, date) VALUES ($1, \'buy\', $2, $3, \'0\', \'2025-01-10\')',
    [(it.rows[0] as { id: number }).id, String(qty), String(price)],
  );
}

beforeAll(async () => {
  process.env.APP_TOKEN_SECRET = "test-secret-for-j4-gap";
  adminPool = new Pool({ connectionString: ADMIN_URL });
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.query(`CREATE DATABASE ${TEST_DB}`);
  const created = createDb(TEST_URL);
  pool = created.pool;
  await migrate(created.db, { migrationsFolder: "./drizzle" });
  app = buildApp(created.db, { investorProfile: { griSnapshot } });
  userA = await createUser("j4-user-a");
  userB = await createUser("j4-user-b");
  userC = await createUser("j4-user-c");
  userD = await createUser("j4-user-d");
}, 60_000);

afterAll(async () => {
  await app.close();
  await pool.end();
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.end();
  delete process.env.APP_TOKEN_SECRET;
}, 30_000);

const auth = (u: TestUser) => ({ authorization: `Bearer ${u.token}` });
const gap = (u: TestUser) => app.inject({ method: "GET", url: "/api/my-allocation/gap", headers: auth(u) });
function answersAt(idx: number): Record<string, string> {
  const out: Record<string, string> = {};
  for (const q of INVESTOR_QUESTIONS) out[q.id] = q.options[Math.min(idx, q.options.length - 1)]!.id;
  return out;
}
const putProfile = (u: TestUser, griTiltEnabled: boolean, idx = 2) =>
  app.inject({ method: "PUT", url: "/api/investor-profile", headers: auth(u), payload: { answers: answersAt(idx), griTiltEnabled } });
type Gap = ReturnType<typeof MyAllocationGapResponseSchema.parse>;
const layerOf = (g: Gap, c: string) => g.layers.find((l) => l.assetClass === c)!;

describe("auth + 404", () => {
  it("không token → 401", async () => {
    const res = await app.inject({ method: "GET", url: "/api/my-allocation/gap" });
    expect(res.statusCode).toBe(401);
  });
  it("chưa có hồ sơ → 404 có hướng dẫn (như my-allocation)", async () => {
    const res = await gap(userA);
    expect(res.statusCode).toBe(404);
    expect((res.json() as { error: string }).error).toContain("Chưa có hồ sơ");
    const alloc = await app.inject({ method: "GET", url: "/api/my-allocation", headers: auth(userA) });
    expect(alloc.statusCode).toBe(404);
    expect(alloc.json()).toEqual(res.json());
  });
});

describe("có hồ sơ, chưa có tài sản", () => {
  it("200 trạng thái rỗng + hướng dẫn nhập #/import, vẫn trả đủ 5 lớp với dải", async () => {
    expect((await putProfile(userA, false)).statusCode).toBe(200);
    const res = await gap(userA);
    expect(res.statusCode).toBe(200);
    const g = MyAllocationGapResponseSchema.parse(res.json());
    expect(g.state).toBe("empty");
    expect(g.importHint).toContain("#/import");
    expect(g.layers).toHaveLength(5);
    expect(g.denominatorVND).toBe(0);
    expect(g.totalVND).toBe(0);
    expect(g.flaggedCount).toBe(0);
  });
});

describe("có tài sản", () => {
  let summaryUsdVnd = 0;
  beforeAll(async () => {
    await addItem(userA.id, "cash", "Sổ tiết kiệm", 1, 400_000_000);
    await addItem(userA.id, "gold", "Vàng miếng", 10, 8_000_000); // 80tr
    await addItem(userA.id, "securities", "Cổ phiếu", 1000, 50_000); // 50tr
    await addItem(userA.id, "crypto", "Crypto", 1, 2_000, "USD"); // 2.000 USD × tỷ giá
    await addItem(userA.id, "real_estate", "Nhà", 1, 3_000_000_000);
    await addItem(userA.id, "debt", "Thẻ", 1, 30_000_000);
    const sum = await app.inject({ method: "GET", url: `/api/portfolio/summary?userId=${userA.id}`, headers: auth(userA) });
    const body = sum.json() as { byCurrency: Array<{ currency: string; amountVND?: number }> };
    summaryUsdVnd = body.byCurrency.find((c) => c.currency === "USD")!.amountVND!;
  });

  it("số khớp B3-N32: crypto = đúng amountVND USD của /summary (không quy đổi lại); mẫu số = 5 lớp", async () => {
    griValue = 20;
    const g = MyAllocationGapResponseSchema.parse((await gap(userA)).json());
    expect(g.state).toBe("ok");
    expect(layerOf(g, "tien_gui").amountVND).toBe(400_000_000);
    expect(layerOf(g, "vang").amountVND).toBe(80_000_000);
    expect(layerOf(g, "co_phieu_vn").amountVND).toBe(50_000_000);
    expect(layerOf(g, "co_phieu_my").amountVND).toBe(0);
    expect(layerOf(g, "crypto").amountVND).toBeCloseTo(summaryUsdVnd, 3);
    expect(g.denominatorVND).toBeCloseTo(530_000_000 + summaryUsdVnd, 3);
    const sumPct = g.layers.reduce((s, l) => s + l.currentPct, 0);
    expect(sumPct).toBeCloseTo(100, 9);
  });

  it("BĐS ngoài phạm vi hiển thị riêng; nợ riêng, KHÔNG trừ mẫu số; không unpriced", async () => {
    const g = MyAllocationGapResponseSchema.parse((await gap(userA)).json());
    expect(g.outside).toEqual([{ group: "bat_dong_san", label: "bất động sản", amountVND: 3_000_000_000 }]);
    expect(g.liabilities.amountVND).toBe(30_000_000);
    expect(g.denominatorVND).toBeLessThan(1_000_000_000);
    expect(g.unpriced).toBeNull();
    expect(g.mapping.length).toBeGreaterThanOrEqual(10);
    expect(g.disclaimer).toContain("KHÔNG phải tư vấn đầu tư");
  });

  it("cờ lệch: tiền gửi chiếm đa số → vượt dải, có câu 'để về trong dải cần bớt …'", async () => {
    const g = MyAllocationGapResponseSchema.parse((await gap(userA)).json());
    const td = layerOf(g, "tien_gui");
    expect(td.status).toBe("above");
    expect(td.flagged).toBe(true);
    expect(td.adjustVND).toBeLessThan(0);
    expect(td.message).toMatch(/cần bớt khoảng [\d.]+ VND ở loại này/);
    expect(g.flaggedCount).toBeGreaterThan(0);
  });

  it("scope user: B có hồ sơ nhưng không tài sản → rỗng, không thấy tài sản của A", async () => {
    await putProfile(userB, false);
    const g = MyAllocationGapResponseSchema.parse((await gap(userB)).json());
    expect(g.state).toBe("empty");
    expect(g.denominatorVND).toBe(0);
    expect(g.outside).toEqual([]);
  });

  it("chỉ BĐS (mẫu số 0) → 200, state no_in_scope, không NaN", async () => {
    await putProfile(userC, false);
    await addItem(userC.id, "real_estate", "Đất", 1, 1_000_000_000);
    const res = await gap(userC);
    expect(res.statusCode).toBe(200);
    const g = MyAllocationGapResponseSchema.parse(res.json());
    expect(g.state).toBe("no_in_scope");
    expect(g.outside[0]!.amountVND).toBe(1_000_000_000);
    expect(JSON.stringify(g)).not.toContain("NaN");
  });

  it("J4b — chứng khoán USD vào lớp cổ phiếu Mỹ QUA ĐƯỜNG API THẬT; chứng khoán VND vào cổ phiếu VN; why/basis ghi vốn đã bỏ vào", async () => {
    await putProfile(userD, false);
    await addItem(userD.id, "securities", "CK USD", 1000, 1, "USD"); // 1.000 USD
    await addItem(userD.id, "securities", "CK VND", 1000, 50_000, "VND"); // 50tr
    const sum = await app.inject({ method: "GET", url: `/api/portfolio/summary?userId=${userD.id}`, headers: auth(userD) });
    const rate = (sum.json() as { meta: { usdRate: number } }).meta.usdRate;
    const g = MyAllocationGapResponseSchema.parse((await gap(userD)).json());
    expect(layerOf(g, "co_phieu_my").amountVND).toBeCloseTo(1000 * rate, 3);
    expect(layerOf(g, "co_phieu_vn").amountVND).toBe(50_000_000);
    expect(g.valuationBasis).toBe("net_invested");
    expect(g.valuationBasisLabel).toContain("vốn đã bỏ vào");
    expect(g.valuationBasisLabel).toContain("chưa theo giá thị trường");
    expect(g.warnings).toEqual([]);
    const why = g.why.find((w) => w.subject === "Tỷ trọng hiện tại")!.text;
    expect(why).toContain("VỐN ĐÃ BỎ VÀO");
    expect(why).not.toContain("tổng quy đổi VND");
  });

  it("nghiêng GRI: tắt → dải gốc; bật + GRI cao → dải dịch (tiltApplied)", async () => {
    griValue = 85;
    await putProfile(userA, false);
    const off = MyAllocationGapResponseSchema.parse((await gap(userA)).json());
    expect(off.tiltApplied).toBe(false);
    await putProfile(userA, true);
    const on = MyAllocationGapResponseSchema.parse((await gap(userA)).json());
    expect(on.tiltApplied).toBe(true);
    expect(on.gri.value).toBe(85);
    const moved = on.layers.filter((l, i) => l.range.min !== off.layers[i]!.range.min || l.range.max !== off.layers[i]!.range.max);
    expect(moved.length).toBeGreaterThan(0);
    // số tiền hiện có không đổi theo nghiêng
    expect(on.denominatorVND).toBeCloseTo(off.denominatorVND, 6);
    griValue = 20;
  });

  it("deny-list toàn response: không tên mã/quỹ/sản phẩm, không mua/bán/nên/khuyến nghị", async () => {
    const text = JSON.stringify((await gap(userA)).json());
    const low = text.toLowerCase();
    for (const w of ["vcb", "fpt", "ssi", "vndirect", "fireant", "quỹ mở", "bảo hiểm nhân thọ", "fmarket", "vinamilk", "hoà phát", "etf", "vn30", "bitcoin"]) {
      expect(low, w).not.toContain(w);
    }
    for (const re of [/\bmua\b/i, /\bbán\b/i, /\bnên\b/i, /khuyến nghị/i, /\bkhuyên\b/i]) expect(text, String(re)).not.toMatch(re);
  });
});
