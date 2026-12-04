// si-market-valuation — định giá thị trường: 3 căn cứ (snapshot / định giá lại / vốn đã bỏ vào),
// cờ cũ, quy đổi USD, làm mới giá (nguồn giá giả — không gọi mạng).
import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../index.js";
import { hashPassword } from "../auth.js";
import { createDb } from "../db/repo.js";
import { uniqueTestDbName } from "../test-db.js";
import type { AutoPriceFetcher } from "../auto-price.js";
import { valueItem } from "@smart-invest/shared";

const HOST = "127.0.0.1:5533";
const CREDENTIALS = "si:si_local_dev";
const TEST_DB = uniqueTestDbName();
const ADMIN_URL = `postgresql://${CREDENTIALS}@${HOST}/postgres`;
const TEST_URL = `postgresql://${CREDENTIALS}@${HOST}/${TEST_DB}`;
const RATE = 25_000;

let adminPool: Pool;
let pool: Pool;
let app: ReturnType<typeof buildApp>;
let tmpData = "";
let token = "";
const ids: Record<string, number> = {};
const quoteCalls: string[] = [];

// si-assets-3 (D3): nguồn giá giả theo LOẠI tài sản (chữ ký cũ nhận mỗi mã — đổi vì vàng không có mã).
const fakeQuote: AutoPriceFetcher = async ({ symbol, classCode, currency }) => {
  quoteCalls.push(symbol ?? classCode);
  if (symbol === "AAA") return { price: "20000", source: "gia-test", asOf: new Date("2026-12-04T03:00:00Z") };
  if (symbol === "ZZZ") throw new Error("nguồn giá lỗi");
  if (classCode === "gold") {
    return currency === "USD"
      ? { price: "444.2000", source: "gc-futures@2026-12-03", asOf: new Date("2026-12-03T00:00:00Z") }
      : { price: "11545000", source: "gc-futures×usdvnd@2026-12-03/2026-11-30", asOf: new Date("2026-11-30T00:00:00Z") };
  }
  return null; // BTC: không có giá
};

type Market = {
  totalVND: number;
  netInvestedVND: number;
  diffVND: number;
  staleCount: number;
  byBasis: Record<string, { count: number; valueVND: number }>;
  items: Array<{ itemId: number; basis: string; qtyHeld: number; price: number | null; stale: boolean; valueNative: number; valueVND: number | null; netInvestedVND: number | null; asOf: string | null }>;
  label: string;
};

beforeAll(async () => {
  process.env.APP_TOKEN_SECRET = "test-secret-market-valuation-1";
  adminPool = new Pool({ connectionString: ADMIN_URL });
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.query(`CREATE DATABASE ${TEST_DB}`);
  const created = createDb(TEST_URL);
  pool = created.pool;
  await migrate(created.db, { migrationsFolder: "./drizzle" });
  tmpData = await fs.mkdtemp(join(tmpdir(), "si-mv-"));
  await fs.writeFile(join(tmpData, "usdvnd.csv"), `date,ticker,close\n2026-11-30,USDVND,${RATE}\n`);

  const uid = ((await pool.query("INSERT INTO app_user (username, password_hash) VALUES ('mvuser', $1) RETURNING id", [hashPassword("mv-pass-123")])).rows[0] as { id: string }).id;
  const gid = ((await pool.query("INSERT INTO asset_group (user_id, name) VALUES ($1, 'MV') RETURNING id", [uid])).rows[0] as { id: number }).id;
  const item = async (key: string, cls: string, cur: string, mode: string, symbol?: string) => {
    ids[key] = ((await pool.query(
      "INSERT INTO asset_item (class_id, group_id, name, currency, valuation_mode, meta) VALUES ((SELECT id FROM asset_class WHERE code = $1), $2, $3, $4, $5, $6) RETURNING id",
      [cls, gid, key, cur, mode, symbol ? JSON.stringify({ symbol }) : null],
    )).rows[0] as { id: number }).id;
  };
  const tx = (key: string, type: string, qty: number, price: number, date: string) =>
    pool.query('INSERT INTO "transaction" (item_id, type, qty, price, fee, date) VALUES ($1, $2, $3, $4, \'0\', $5)', [ids[key], type, String(qty), String(price), date]);

  // 1. CK có mã + snapshot mới: mua 100 @10.000, bán 20 @12.000 → giữ 80; giá 15.000 → 1.200.000
  await item("ck", "securities", "VND", "auto", "AAA");
  await tx("ck", "buy", 100, 10_000, "2025-01-10");
  await tx("ck", "sell", 20, 12_000, "2025-03-10");
  // 2. Crypto USD có mã + snapshot CŨ (10 ngày): 0,5 @ 60.000 USD; giá 80.000 → 40.000 USD
  await item("btc", "crypto", "USD", "auto", "BTC");
  await tx("btc", "buy", 0.5, 60_000, "2025-01-10");
  // 3. BĐS định giá tay: mua 2 tỷ, định giá lại 2,5 tỷ (cũ > 180 ngày), sau đó mua thêm 100tr
  await item("bds", "real_estate", "VND", "manual");
  await tx("bds", "buy", 1, 2_000_000_000, "2025-01-10");
  await tx("bds", "revaluation", 1, 2_500_000_000, "2025-06-01");
  await tx("bds", "buy", 1, 100_000_000, "2025-07-01");
  // 4. Tiền gửi không mã → vốn đã bỏ vào
  await item("cash", "cash", "VND", "manual");
  await tx("cash", "deposit", 1, 50_000_000, "2025-01-10");
  // 5. Có mã nhưng CHƯA có snapshot → vốn đã bỏ vào
  await item("zzz", "securities", "VND", "auto", "ZZZ");
  await tx("zzz", "buy", 10, 1_000, "2025-01-10");
  // 6. Tài sản dòng tiền chỉ có vốn góp (escrow) → chưa định giá, không vào tổng (giữ hành vi cũ)
  await item("thue", "real_estate", "VND", "cashflow");
  await tx("thue", "escrow", 1, 500_000_000, "2025-01-10");

  await pool.query("INSERT INTO price_snapshot (symbol, ts, price, source) VALUES ('AAA', now() - interval '1 day', '15000', 't'), ('AAA', now() - interval '30 day', '9000', 't'), ('BTC', now() - interval '10 day', '80000', 't')");

  // Vàng: 2 chỉ (đơn vị "chỉ") để kiểm khoá GOLD_VND_CHI; 1 khoản vàng USD để kiểm khoá GOLD_USD_CHI.
  await item("vang", "gold", "VND", "auto");
  await pool.query("UPDATE asset_item SET unit = 'chỉ' WHERE id = $1", [ids.vang]);
  await tx("vang", "buy", 2, 11_000_000, "2025-01-10");
  await item("vangusd", "gold", "USD", "auto");
  await pool.query("UPDATE asset_item SET unit = 'chỉ' WHERE id = $1", [ids.vangusd]);
  await tx("vangusd", "buy", 1, 400, "2025-01-10");
  // Crypto để VND (không phải USD) → giá USD × tỷ giá.
  await item("eth", "crypto", "VND", "auto", "ETH");
  await tx("eth", "buy", 1, 40_000_000, "2025-01-10");

  app = buildApp(created.db, { dataDir: tmpData, fetchAutoPrice: fakeQuote });
  const login = await app.inject({ method: "POST", url: "/api/auth/login", payload: { username: "mvuser", password: "mv-pass-123" } });
  token = (login.json() as { token: string }).token;
}, 60_000);

afterAll(async () => {
  await app.close();
  await pool.end();
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.end();
  await fs.rm(tmpData, { recursive: true, force: true });
  delete process.env.APP_TOKEN_SECRET;
}, 30_000);

const byId = (m: Market, key: string) => m.items.find((i) => i.itemId === ids[key])!;

describe("si-market-valuation — GET /api/portfolio/summary → market", () => {
  it("định giá từng khoản đúng căn cứ + số", async () => {
    const res = await app.inject({ method: "GET", url: "/api/portfolio/summary", headers: { authorization: `Bearer ${token}` } });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { totalVND: number; market: Market; meta: { valuationBasis: string } };
    const m = body.market;

    const ck = byId(m, "ck");
    expect(ck).toMatchObject({ basis: "price_snapshot", qtyHeld: 80, price: 15_000, stale: false, valueVND: 1_200_000, netInvestedVND: 760_000 });

    const btc = byId(m, "btc");
    expect(btc).toMatchObject({ basis: "price_snapshot", price: 80_000, stale: true, valueNative: 40_000, valueVND: 40_000 * RATE, netInvestedVND: 30_000 * RATE });

    const bds = byId(m, "bds");
    expect(bds).toMatchObject({ basis: "revaluation", asOf: "2025-06-01", stale: true, valueVND: 2_600_000_000, netInvestedVND: 2_100_000_000 });

    expect(byId(m, "cash")).toMatchObject({ basis: "net_invested", asOf: null, stale: false, valueVND: 50_000_000 });
    expect(byId(m, "zzz")).toMatchObject({ basis: "net_invested", price: null, valueVND: 10_000 });

    // si-assets-3: vàng/crypto chưa có snapshot → vẫn theo vốn (làm mới giá ở test dưới mới có).
    expect(byId(m, "vang")).toMatchObject({ basis: "net_invested", snapshotKey: "GOLD_VND_CHI", valueVND: 22_000_000 });
    expect(byId(m, "vangusd")).toMatchObject({ basis: "net_invested", snapshotKey: "GOLD_USD_CHI", valueNative: 400 });
    expect(byId(m, "eth")).toMatchObject({ basis: "net_invested", snapshotKey: "ETH", valueVND: 40_000_000 });

    const total = 1_200_000 + 40_000 * RATE + 2_600_000_000 + 50_000_000 + 10_000 + 22_000_000 + 400 * RATE + 40_000_000;
    const invested = 760_000 + 30_000 * RATE + 2_100_000_000 + 50_000_000 + 10_000 + 22_000_000 + 400 * RATE + 40_000_000;
    expect(m.totalVND).toBe(total);
    expect(m.netInvestedVND).toBe(invested);
    expect(m.diffVND).toBe(total - invested);
    // tổng "vốn đã bỏ vào" cũ không đổi và khớp lớp market
    expect(body.totalVND).toBe(invested);
    expect(body.meta.valuationBasis).toBe("net_invested");
    expect(m.byBasis.price_snapshot).toEqual({ count: 2, valueVND: 1_200_000 + 40_000 * RATE });
    expect(m.byBasis.revaluation).toEqual({ count: 1, valueVND: 2_600_000_000 });
    expect(m.byBasis.net_invested).toEqual({ count: 5, valueVND: 50_010_000 + 22_000_000 + 400 * RATE + 40_000_000 });
    expect(m.staleCount).toBe(2);
    expect(m.label).toContain("không phải tư vấn đầu tư");
  });
});

describe("si-assets-2 — test chéo: API định giá thị trường ≡ valueItem (cùng nguồn số với trang Tài sản)", () => {
  it("mọi khoản trong market.items khớp valueItem tính từ đúng dữ liệu trong DB", async () => {
    const res = await app.inject({ method: "GET", url: "/api/portfolio/summary", headers: { authorization: `Bearer ${token}` } });
    expect(res.statusCode).toBe(200);
    const m = (res.json() as { market: Market }).market;

    // Đọc lại ĐÚNG dữ liệu mà API đọc: giao dịch theo item + snapshot gần nhất theo mã.
    const txs = await pool.query(
      `SELECT t.item_id, t.type, t.qty, t.price, t.date FROM "transaction" t ORDER BY t.date, t.id`,
    );
    const snaps = await pool.query(
      `SELECT DISTINCT ON (symbol) symbol, price, ts FROM price_snapshot ORDER BY symbol, ts DESC`,
    );
    const items = await pool.query(
      `SELECT ai.id, NULLIF(UPPER(TRIM(ai.meta->>'symbol')), '') AS symbol FROM asset_item ai`,
    );
    const snapBySymbol = new Map((snaps.rows as Array<{ symbol: string; price: string; ts: string }>).map((r) => [r.symbol, r]));

    const apiById = new Map(m.items.map((i) => [i.itemId, i]));
    for (const it of items.rows as Array<{ id: number; symbol: string | null }>) {
      const snap = it.symbol ? snapBySymbol.get(it.symbol) : undefined;
      const local = valueItem({
        txs: (txs.rows as Array<{ item_id: number; type: string; qty: string; price: string; date: string }>)
          .filter((t) => t.item_id === it.id)
          .map((t) => ({ type: t.type, qty: t.qty, price: t.price, date: t.date })),
        snapshotPrice: snap?.price ?? null,
        snapshotAt: snap?.ts ?? null,
      });
      const api = apiById.get(it.id);
      // Khoản chỉ có vốn góp (escrow) chưa định giá → API bỏ qua (giữ hành vi cũ).
      if (!api) {
        expect(local).toMatchObject({ value: 0, netInvested: 0, qtyHeld: 0 });
        continue;
      }
      expect({ basis: api.basis, qtyHeld: api.qtyHeld, price: api.price, valueNative: api.valueNative, netInvestedNative: local.netInvested })
        .toEqual({ basis: local.basis, qtyHeld: local.qtyHeld, price: local.basis === "price_snapshot" ? local.price : null, valueNative: local.value, netInvestedNative: local.netInvested });
    }
    // 8 khoản có giá trị + 1 khoản escrow bị bỏ qua
    expect(m.items).toHaveLength(8);
  });
});

describe("si-market-valuation — POST /api/portfolio/refresh-prices", () => {
  it("không token → 401", async () => {
    const res = await app.inject({ method: "POST", url: "/api/portfolio/refresh-prices", payload: {} });
    expect(res.statusCode).toBe(401);
  });

  it("lấy giá các mã CỦA user, lưu snapshot, trả định giá mới; mã lỗi/không giá vào failed", async () => {
    const res = await app.inject({ method: "POST", url: "/api/portfolio/refresh-prices", headers: { authorization: `Bearer ${token}` }, payload: {} });
    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      refreshed: Array<{ key: string; symbol: string | null; name: string; price: number; source: string; asOf: string }>;
      failed: Array<{ key: string | null; symbol: string | null; name: string; error: string }>;
      market: Market;
    };
    // si-assets-3: làm mới theo loại — chứng khoán theo mã, vàng theo khoá tổng hợp (không cần mã).
    expect([...quoteCalls].sort()).toEqual(["AAA", "BTC", "ETH", "ZZZ", "gold", "gold"]);
    expect(body.refreshed.map((r) => r.key).sort()).toEqual(["AAA", "GOLD_USD_CHI", "GOLD_VND_CHI"]);
    const aaa = body.refreshed.find((r) => r.key === "AAA")!;
    expect(aaa).toMatchObject({ symbol: "AAA", price: 20_000, source: "gia-test", asOf: "2026-12-04T03:00:00.000Z" });
    const goldVnd = body.refreshed.find((r) => r.key === "GOLD_VND_CHI")!;
    expect(goldVnd).toMatchObject({ symbol: null, price: 11_545_000, source: "gc-futures×usdvnd@2026-12-03/2026-11-30", asOf: "2026-11-30T00:00:00.000Z" });
    // Thất bại: lý do cụ thể từng khoản (không im lặng).
    expect(body.failed.map((f) => f.key).sort()).toEqual(["BTC", "ETH", "ZZZ"]);
    expect(body.failed.find((f) => f.key === "ZZZ")?.error).toContain("nguồn giá lỗi");
    expect(body.failed.find((f) => f.key === "BTC")?.error).toContain("không có dữ liệu");
    const ck = byId(body.market, "ck");
    expect(ck).toMatchObject({ basis: "price_snapshot", price: 20_000, stale: false, valueVND: 1_600_000, priceSource: "gia-test" });
    // Vàng VND: 2 chỉ × 11.545.000 = 23.090.000; nguồn + ngày của giá đi kèm (30/11, còn trong 7 ngày → chưa cũ).
    expect(byId(body.market, "vang")).toMatchObject({
      basis: "price_snapshot", snapshotKey: "GOLD_VND_CHI", price: 11_545_000, qtyHeld: 2, valueVND: 23_090_000,
      priceSource: "gc-futures×usdvnd@2026-12-03/2026-11-30", asOf: "2026-11-30", stale: false,
    });
    // Vàng USD: giá theo USD/chỉ, quy đổi VND khi cộng tổng.
    expect(byId(body.market, "vangusd")).toMatchObject({ basis: "price_snapshot", snapshotKey: "GOLD_USD_CHI", price: 444.2, valueNative: 444.2, valueVND: 444.2 * RATE });
    // Danh sách tài sản (repo) cũng thấy giá vàng theo khoá tổng hợp + nguồn + thời điểm.
    const list = await app.inject({ method: "GET", url: "/api/asset-items?userId=" + (await pool.query("SELECT user_id FROM asset_group WHERE id = (SELECT group_id FROM asset_item WHERE id = $1)", [ids.vang])).rows[0]!.user_id, headers: { authorization: `Bearer ${token}` } });
    const vangItem = (list.json() as Array<{ id: number; latestPrice: string | null; latestPriceSource: string | null; latestPriceAt: string | null }>).find((i) => i.id === ids.vang)!;
    expect(vangItem).toMatchObject({ latestPriceSource: "gc-futures×usdvnd@2026-12-03/2026-11-30", latestPriceAt: "2026-11-30T00:00:00.000Z" });
    expect(Number(vangItem.latestPrice)).toBe(11_545_000);
    const snaps = await pool.query("SELECT count(*)::int n FROM price_snapshot WHERE symbol = 'AAA'");
    expect((snaps.rows[0] as { n: number }).n).toBe(3);
    // A7: thao tác làm mới giá vào nhật ký đúng 1 dòng
    const audit = await pool.query("SELECT entity FROM audit_log WHERE action = 'POST /api/portfolio/refresh-prices'");
    expect(audit.rows).toEqual([{ entity: "price_snapshot" }]);
  });
});
