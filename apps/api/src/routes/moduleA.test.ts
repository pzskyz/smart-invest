import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../index.js";
import { resetCafeFBoardCache } from "./moduleA.js";
import { createDb } from "../db/repo.js";
import { uniqueTestDbName } from "../test-db.js";

// Test tích hợp 12 endpoint Module A — chạy trên DB test riêng `si_test`:
// tạo từ container si-postgres, migrate, test, rồi XÓA DB (luật 0.10).
const HOST = "127.0.0.1:5533";
const CREDENTIALS = "si:si_local_dev";
const TEST_DB = uniqueTestDbName();
const ADMIN_URL = `postgresql://${CREDENTIALS}@${HOST}/postgres`;
const TEST_URL = `postgresql://${CREDENTIALS}@${HOST}/${TEST_DB}`;

let adminPool: Pool;
let pool: Pool;
let app: Awaited<ReturnType<typeof buildApp>>;

const userId = crypto.randomUUID();

beforeAll(async () => {
  // B3-N16: middleware auth chặn /api không token — suite này test Module A
  // không token → bật dev fallback (prod không set).
  process.env.AUTH_DISABLED = "1";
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

// B2-N07: GET /api/asset-items?userId= song song ?groupId= — group riêng để không
// ảnh hưởng các test khác dùng ?groupId=toHaveLength(1).
describe("asset-items GET ?userId / ?groupId (B2-N07)", () => {
  let b2n07GroupId: number;
  let withSnapshotId: number;
  let noSnapshotId: number;

  beforeAll(async () => {
    const r = await app.inject({
      method: "POST",
      url: "/api/asset-groups",
      payload: { userId, name: "B2-N07 suite" },
    });
    b2n07GroupId = r.json().id;

    const a = await app.inject({
      method: "POST",
      url: "/api/asset-items",
      payload: {
        groupId: b2n07GroupId,
        assetClassCode: "securities",
        name: "VIC",
        meta: { symbol: "VIC-B2N07" },
      },
    });
    withSnapshotId = a.json().id;

    const b = await app.inject({
      method: "POST",
      url: "/api/asset-items",
      payload: {
        groupId: b2n07GroupId,
        assetClassCode: "cash",
        name: "Sổ tiết kiệm (không giá)",
        meta: { term: 12 },
      },
    });
    noSnapshotId = b.json().id;

    // 2 snapshot cho symbol "VIC-B2N07" — latest phải là ts mới hơn.
    await app.inject({
      method: "POST",
      url: "/api/price-snapshots",
      payload: {
        symbol: "VIC-B2N07",
        price: "45000",
        source: "test",
        capturedAt: "2026-10-20T08:00:00+07:00",
      },
    });
    await app.inject({
      method: "POST",
      url: "/api/price-snapshots",
      payload: {
        symbol: "VIC-B2N07",
        price: "52000",
        source: "test",
        capturedAt: "2026-10-21T08:00:00+07:00",
      },
    });
  });

  it("?userId trả items kèm groupName + assetClassName + latestPrice gần nhất", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/api/asset-items?userId=${userId}`,
    });
    expect(res.statusCode).toBe(200);
    const items = res.json() as Array<{
      id: number;
      name: string;
      groupName: string;
      assetClassCode: string;
      assetClassName: string;
      latestPrice: string | null;
    }>;
    const vic = items.find((i) => i.id === withSnapshotId);
    expect(vic).toBeDefined();
    expect(vic!.groupName).toBe("B2-N07 suite");
    expect(vic!.assetClassCode).toBe("securities");
    expect(vic!.assetClassName).toMatch(/Chứng khoán/);
    expect(Number(vic!.latestPrice)).toBe(52000);
  });

  it("?userId trả latestPrice null cho item chưa có snapshot", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/api/asset-items?userId=${userId}`,
    });
    const items = res.json() as Array<{ id: number; latestPrice: string | null }>;
    const target = items.find((i) => i.id === noSnapshotId);
    expect(target).toBeDefined();
    expect(target!.latestPrice).toBeNull();
  });

  it("?groupId vẫn dùng backward compat (trả cùng shape mới)", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/api/asset-items?groupId=${b2n07GroupId}`,
    });
    expect(res.statusCode).toBe(200);
    const items = res.json() as Array<{
      id: number;
      groupName: string;
      latestPrice: string | null;
    }>;
    const vic = items.find((i) => i.id === withSnapshotId);
    expect(vic).toBeDefined();
    expect(vic!.groupName).toBe("B2-N07 suite");
    expect(Number(vic!.latestPrice)).toBe(52000);
  });

  it("thiếu cả userId và groupId → 400", async () => {
    const res = await app.inject({ method: "GET", url: "/api/asset-items" });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatch(/userId|groupId/i);
  });

  it("userId sai định dạng → 400", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/asset-items?userId=khong-phai-uuid",
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatch(/uuid/i);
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

// B2-N11: GET /api/quote/:symbol — chuỗi fallback FireAnt → CafeF → CoinGecko.
// Mock global fetch: CafeF (banggia.cafef.vn) và CoinGecko (api.coingecko.com).
// FireAnt bị bỏ qua vì test env không có FIREANT_TOKEN.
describe("GET /api/quote/:symbol (multi-source B2-N11)", () => {
  afterEach(() => vi.unstubAllGlobals());

  function mockFetch(handler: (url: string) => unknown) {
    const fn = vi.fn(async (url: string | URL | Request) => {
      const data = handler(String(url));
      return { ok: true, status: 200, json: async () => data } as unknown as Response;
    });
    vi.stubGlobal("fetch", fn);
    return fn;
  }

  it("crypto BTC → CoinGecko trả giá USD + snapshot source=coingecko", async () => {
    const fn = mockFetch((url) => {
      if (url.includes("banggia.cafef.vn")) return []; // CafeF miss crypto
      if (url.includes("api.coingecko.com")) return { bitcoin: { usd: 77000 } };
      return {};
    });
    const res = await app.inject({ method: "GET", url: "/api/quote/BTC" });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.source).toBe("coingecko");
    expect(Number(body.price)).toBe(77000);
    expect(body.snapshot.symbol).toBe("BTC");
    expect(body.snapshot.source).toBe("coingecko");
    // CoinGecko chỉ nhận 1 lần (không thử lung tung), CafeF 2 center.
    const cgCalls = fn.mock.calls.filter((c) => String(c[0]).includes("api.coingecko.com"));
    expect(cgCalls.length).toBe(1);
    expect(String(cgCalls[0]?.[0])).toContain("ids=bitcoin");
  });

  it("crypto ETH → CoinGecko (map ethereum)", async () => {
    mockFetch((url) => {
      if (url.includes("banggia.cafef.vn")) return [];
      if (url.includes("api.coingecko.com")) return { ethereum: { usd: 3200.5 } };
      return {};
    });
    const res = await app.inject({ method: "GET", url: "/api/quote/ETH" });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.source).toBe("coingecko");
    expect(Number(body.price)).toBe(3200.5);
  });

  it("cổ phiếu VN TPB → vẫn CafeF như cũ (không đụng CoinGecko)", async () => {
    const fn = mockFetch((url) => {
      if (url.includes("center=1")) return [{ a: "TPB", l: 12.9 }];
      if (url.includes("center=2")) return [];
      return {};
    });
    const res = await app.inject({ method: "GET", url: "/api/quote/TPB" });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.source).toBe("cafef");
    expect(Number(body.price)).toBe(12900); // l=12.9 nghìn VND → 12,900
    const cgCalls = fn.mock.calls.filter((c) => String(c[0]).includes("api.coingecko.com"));
    expect(cgCalls.length).toBe(0); // CafeF match → không fallback CoinGecko
  });

  it("mã lạ (không thuộc map) → 404 message rõ", async () => {
    mockFetch((url) => {
      if (url.includes("banggia.cafef.vn")) return [];
      return {};
    });
    const res = await app.inject({ method: "GET", url: "/api/quote/XYZUNKNOWN" });
    expect(res.statusCode).toBe(404);
    expect(res.json().error).toMatch(/XYZUNKNOWN/);
  });
});

// B2-N12: CafeF full-board cache TTL 60s — quote mọi ticker VN với ≤2
// request/phút tới CafeF bất kể số lần gọi.
describe("GET /api/quote (full-board cache B2-N12)", () => {
  afterEach(() => vi.unstubAllGlobals());
  beforeEach(() => resetCafeFBoardCache());

  it("2 ticker khác nhau liên tiếp → CafeF chỉ fetch 1 lần (2 center), ticker lạ vẫn tra được", async () => {
    const BOARD = [
      { a: "HPG", l: 28.5 },
      { a: "VNM", l: 68.2 },
      { a: "MWG", l: 55.0 },
    ];
    const fn = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      const data = u.includes("banggia.cafef.vn")
        ? // trả board thật cho cả 2 center (center 2 trả phần còn lại giả lập)
          (u.includes("center=1") ? BOARD : [{ a: "SHB", l: 9.8 }])
        : {};
      return { ok: true, status: 200, json: async () => data } as unknown as Response;
    });
    vi.stubGlobal("fetch", fn);

    const hpg = await app.inject({ method: "GET", url: "/api/quote/HPG" });
    expect(hpg.statusCode).toBe(200);
    expect(hpg.json().source).toBe("cafef");
    expect(Number(hpg.json().price)).toBe(28500); // 28.5 nghìn → 28,500

    const vnm = await app.inject({ method: "GET", url: "/api/quote/VNM" });
    expect(vnm.statusCode).toBe(200);
    expect(Number(vnm.json().price)).toBe(68200);

    const shb = await app.inject({ method: "GET", url: "/api/quote/SHB" });
    expect(shb.statusCode).toBe(200);
    expect(Number(shb.json().price)).toBe(9800);

    // 3 lần quote nhưng CafeF chỉ bị gọi đúng 2 lần (1 lần board = 2 center),
    // còn 1 lần tra từ cache.
    const cafefCalls = fn.mock.calls.filter((c) => String(c[0]).includes("banggia.cafef.vn"));
    expect(cafefCalls.length).toBe(2);
  });
});
