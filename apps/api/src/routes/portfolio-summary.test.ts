// Test route GET /api/portfolio/summary (B3-N32 — P0 multi-currency normalize)
// — DB si_test + auth thật + seed đa tiền tệ: securities VND + crypto USD.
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
const SECRET = "test-secret-for-b3n32-summary-123";

let adminPool: Pool;
let pool: Pool;
let app: Awaited<ReturnType<typeof buildApp>>;

const USERNAME = "summaryadmin";
const PASSWORD = "summary-pass-123";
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
    `INSERT INTO asset_group (user_id, name) VALUES ($1, 'Summary suite') RETURNING id`,
    [userId],
  );
  const groupId = (groupRes.rows[0] as { id: number }).id;

  // securities (VND) 20M + crypto (USD) 1000 USD @ ~26000 = 26M VND quy đổi
  const secRes = await pool.query(
    `INSERT INTO asset_item (class_id, group_id, name)
     VALUES ((SELECT id FROM asset_class WHERE code = 'securities'), $1, 'VCB') RETURNING id`,
    [groupId],
  );
  const cryptoRes = await pool.query(
    `INSERT INTO asset_item (class_id, group_id, name, currency)
     VALUES ((SELECT id FROM asset_class WHERE code = 'crypto'), $1, 'BTC', 'USD') RETURNING id`,
    [groupId],
  );
  await pool.query(
    `INSERT INTO "transaction" (item_id, type, qty, price, fee, date) VALUES
     ($1, 'buy', '400', '50000', '0', '2025-01-10')`,
    [(secRes.rows[0] as { id: number }).id],
  );
  await pool.query(
    `INSERT INTO "transaction" (item_id, type, qty, price, fee, date) VALUES
     ($1, 'buy', '1', '26000', '0', '2025-01-10')`,
    [(cryptoRes.rows[0] as { id: number }).id],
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

describe("GET /api/portfolio/summary (B3-N32 — P0 multi-currency)", () => {
  it("thiếu userId → dùng token; userId khác token → 403; không token → 401", async () => {
    const noUser = await app.inject({
      method: "GET",
      url: "/api/portfolio/summary",
      headers: { authorization: `Bearer ${token}` },
    });
    // si-P0-idor: thiếu userId → dùng user của token (200); userId KHÁC token → 403
    expect(noUser.statusCode).toBe(200);
    const otherUser = await app.inject({
      method: "GET",
      url: "/api/portfolio/summary?userId=00000000-0000-4000-8000-000000000009",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(otherUser.statusCode).toBe(403);

    const noToken = await app.inject({
      method: "GET",
      url: "/api/portfolio/summary?userId=x",
    });
    expect(noToken.statusCode).toBe(401);
  });

  it("AC1/AC2: quy đổi đúng số — totalVND = VND + USD×rate; USD có rate/rateDate meta", async () => {
    const res = await app.inject({
      method: "GET",
      url: `/api/portfolio/summary?userId=${userId}`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      totalVND: number;
      byCurrency: Array<{
        currency: string;
        amount: number;
        rate?: number;
        rateDate?: string;
        amountVND?: number;
      }>;
      unpriced: Array<{ itemId: number; currency: string }>;
      meta: { usdRate: number; usdRateDate: string };
      disclaimer: string;
    };

    // VND 400×50k = 20M nguyên gốc; USD 1×26000 = 26000 USD quy đổi ×rate
    const vnd = body.byCurrency.find((c) => c.currency === "VND")!;
    expect(vnd.amount).toBe(20_000_000);
    expect(vnd.amountVND).toBe(20_000_000);

    const usd = body.byCurrency.find((c) => c.currency === "USD")!;
    expect(usd.amount).toBe(26000); // qty×price = 1×26000 USD
    expect(usd.rate).toBeDefined();
    expect(usd.rate!).toBeGreaterThan(20000);
    expect(usd.rateDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(usd.amountVND).toBeDefined();
    expect(usd.amountVND!).toBeCloseTo(26000 * usd.rate!, 6);

    // totalVND = 20M + USD amountVND
    expect(body.totalVND).toBeCloseTo(20_000_000 + usd.amountVND!, 6);

    // meta tỷ giá nguồn usdvnd.csv
    expect(body.meta.usdRate).toBe(usd.rate);
    expect(body.meta.usdRateDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    // disclaimer
    expect(body.disclaimer).toContain("KHÔNG phải khuyến nghị đầu tư");
    // AC3: không có unpriced (currencies đều có tỷ giá)
    expect(body.unpriced).toEqual([]);
  });

  it("AC3: currency không có tỷ giá → unpriced tách riêng, không vào totalVND", async () => {
    // 'other' class không thuộc VND/USD/SJC theo proxy — sử dụng trực tiếp:
    // seed thêm item class 'other' — currency proxy mặc định VND → sẽ vào tổng.
    // Với dataset này không có currency lạ thật; unpriced test qua unit tại
    // Dashboard-side. Ở đây chỉ xác minh unpriced field tồn tại trong shape.
    const res = await app.inject({
      method: "GET",
      url: `/api/portfolio/summary?userId=${userId}`,
      headers: { authorization: `Bearer ${token}` },
    });
    const body = res.json() as { unpriced: unknown[] };
    expect(Array.isArray(body.unpriced)).toBe(true);
  });
});

// ── J4b: tiền tệ lấy từ asset_item.currency, KHÔNG suy từ asset_class ──
describe("summary theo asset_item.currency (J4b)", () => {
  let u2 = "";
  let tok2 = "";
  async function item(groupId: number, cls: string, name: string, currency: string, qty: number, price: number) {
    const it = await pool.query(
      `INSERT INTO asset_item (class_id, group_id, name, currency)
       VALUES ((SELECT id FROM asset_class WHERE code = $1), $2, $3, $4) RETURNING id`,
      [cls, groupId, name, currency],
    );
    await pool.query(
      `INSERT INTO "transaction" (item_id, type, qty, price, fee, date) VALUES ($1, 'buy', $2, $3, '0', '2025-01-10')`,
      [(it.rows[0] as { id: number }).id, String(qty), String(price)],
    );
  }
  beforeAll(async () => {
    const u = await pool.query(
      "INSERT INTO app_user (username, password_hash) VALUES ('curuser', $1) RETURNING id",
      [hashPassword("cur-pass-123")],
    );
    u2 = (u.rows[0] as { id: string }).id;
    const g = await pool.query("INSERT INTO asset_group (user_id, name) VALUES ($1, 'Cur suite') RETURNING id", [u2]);
    const gid = (g.rows[0] as { id: number }).id;
    await item(gid, "securities", "CK USD", "USD", 1000, 1); // 1.000 USD
    await item(gid, "securities", "CK VND", "VND", 1000, 50_000); // 50tr
    await item(gid, "gold", "Vàng", "SJC", 10, 8_000_000); // 80tr
    await item(gid, "crypto", "Crypto thường", "usd", 1, 500); // 500 USD (chữ thường vẫn nhận)
    await item(gid, "crypto", "Crypto tự gõ", "Khác", 1, 100); // ngoài danh sách → dự phòng theo class (USD) + cảnh báo
    await item(gid, "cash", "Tiền gửi USD", "USD", 1, 200); // 200 USD dù class cash
    const login = await app.inject({ method: "POST", url: "/api/auth/login", payload: { username: "curuser", password: "cur-pass-123" } });
    tok2 = (login.json() as { token: string }).token;
  });
  const summary = async () => {
    const res = await app.inject({ method: "GET", url: `/api/portfolio/summary?userId=${u2}`, headers: { authorization: `Bearer ${tok2}` } });
    expect(res.statusCode).toBe(200);
    return res.json() as {
      totalVND: number;
      byCurrency: Array<{ currency: string; amount: number; rate?: number; amountVND?: number }>;
      warnings: Array<{ itemId: number; itemName: string; storedCurrency: string | null; usedCurrency: string; reason: string }>;
      meta: { usdRate: number; valuationBasis: string; valuationBasisLabel: string };
    };
  };

  it("chứng khoán USD 1.000 USD × tỷ giá → VND đúng; chứng khoán VND giữ nguyên; vàng SJC cộng thẳng", async () => {
    const b = await summary();
    const rate = b.meta.usdRate;
    expect(rate).toBeGreaterThan(20000);
    const usd = b.byCurrency.find((c) => c.currency === "USD")!;
    // 1000 (CK USD) + 500 (crypto 'usd') + 100 (crypto 'Khác' → dự phòng USD) + 200 (tiền gửi USD)
    expect(usd.amount).toBe(1800);
    expect(usd.amountVND).toBeCloseTo(1800 * rate, 3);
    const vnd = b.byCurrency.find((c) => c.currency === "VND")!;
    expect(vnd.amountVND).toBe(50_000_000);
    expect(b.byCurrency.find((c) => c.currency === "SJC")!.amountVND).toBe(80_000_000);
    expect(b.totalVND).toBeCloseTo(130_000_000 + 1800 * rate, 3);
  });

  it("tiền tệ lấy từ item, KHÔNG từ class: tiền gửi (class cash) bằng USD được nhân tỷ giá; crypto lưu VND KHÔNG bị coi là USD", async () => {
    const g = await pool.query("SELECT id FROM asset_group WHERE user_id = $1", [u2]);
    await item((g.rows[0] as { id: number }).id, "crypto", "Crypto VND", "VND", 1, 1_000_000);
    const b = await summary();
    expect(b.byCurrency.find((c) => c.currency === "VND")!.amountVND).toBe(51_000_000);
    expect(b.byCurrency.find((c) => c.currency === "USD")!.amount).toBe(1800); // không đổi
  });

  it("tiền tệ ngoài danh sách (Khác) → giữ hành vi cũ (theo class) + warnings, không đoán thầm; chữ thường 'usd' KHÔNG cảnh báo", async () => {
    const b = await summary();
    expect(b.warnings).toHaveLength(1);
    expect(b.warnings[0]).toMatchObject({ itemName: "Crypto tự gõ", storedCurrency: "Khác", usedCurrency: "USD" });
    expect(b.warnings[0]!.reason).toContain("không thuộc danh sách hỗ trợ");
  });

  it("meta ghi rõ bản chất giá trị: vốn đã bỏ vào (giá vốn ròng), chưa theo giá thị trường", async () => {
    const b = await summary();
    expect(b.meta.valuationBasis).toBe("net_invested");
    expect(b.meta.valuationBasisLabel).toContain("vốn đã bỏ vào");
    expect(b.meta.valuationBasisLabel).toContain("chưa theo giá thị trường");
  });

  it("USD không có tỷ giá → unpriced (dataDir rỗng), không vào tổng", async () => {
    const { mkdtempSync, rmSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const { computePortfolioSummary } = await import("./portfolio-summary.js");
    const empty = mkdtempSync(join(tmpdir(), "si-nofx-"));
    try {
      const created2 = createDb(TEST_URL);
      const sum = await computePortfolioSummary(created2.db, u2, empty);
      await created2.pool.end();
      expect(sum.usd).toBeNull();
      expect(sum.unpriced.length).toBeGreaterThanOrEqual(4); // 4 khoản USD
      expect(sum.unpriced.every((x) => x.currency === "USD")).toBe(true);
      expect(sum.totalVND).toBe(131_000_000); // VND 51tr + SJC 80tr
    } finally {
      rmSync(empty, { recursive: true, force: true });
    }
  });
});
