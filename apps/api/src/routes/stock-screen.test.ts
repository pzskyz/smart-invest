// Test K3 — GET /api/stock-screen: 401 / 404 (chưa hồ sơ) / 503 (chưa dữ liệu) / 200; scope user;
// lưu ý trùng ngành theo khoản có mã CỦA CHÍNH user; cờ dữ liệu cũ. Dữ liệu TỔNG HỢP trong thư mục tạm.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { StockDetailResponseSchema, StockScreenResponseSchema, WatchlistResponseSchema, type StockScreenResponse } from "@smart-invest/shared";
import { INVESTOR_QUESTIONS } from "@smart-invest/backtest";
import { buildApp } from "../index.js";
import { hashPassword } from "../auth.js";
import { createDb } from "../db/repo.js";
import { uniqueTestDbName } from "../test-db.js";

const HOST = "127.0.0.1:5533";
const CREDENTIALS = "si:si_local_dev";
const TEST_DB = uniqueTestDbName();
const ADMIN_URL = `postgresql://${CREDENTIALS}@${HOST}/postgres`;
const TEST_URL = `postgresql://${CREDENTIALS}@${HOST}/${TEST_DB}`;
const SECRET = "test-secret-for-k3-stock-screen";
const TODAY = new Date().toISOString().slice(0, 10);

let adminPool: Pool;
let pool: Pool;
let app: Awaited<ReturnType<typeof buildApp>>;
let emptyApp: Awaited<ReturnType<typeof buildApp>>;
let tmpData = "";
let emptyDir = "";

/** 400 ngày lịch liên tiếp tới 2026-12-02; VN30 xen kẽ ±1%; AAA β=0,5 (thanh khoản 100 tỷ), BBB β=1,4 (10 tỷ). */
function writeSynthetic(dir: string): void {
  const dates: string[] = [];
  const t = new Date(Date.UTC(2026, 11, 2));
  t.setUTCDate(t.getUTCDate() - 399);
  for (let i = 0; i < 400; i++) {
    dates.push(t.toISOString().slice(0, 10));
    t.setUTCDate(t.getUTCDate() + 1);
  }
  const idx: number[] = [];
  dates.forEach((_, i) => idx.push(i === 0 ? 1000 : idx[i - 1]! * (1 + (i % 2 ? 0.01 : -0.01))));
  writeFileSync(join(dir, "vn30.csv"), ["date,ticker,close,open,high,low,volume", ...dates.map((d, i) => `${d},VN30,${idx[i]},0,0,0,0`)].join("\n") + "\n");
  const rows = ["date,ticker,close,adj_close,value"];
  for (const [sym, beta, value] of [["AAA", 0.5, 1e11], ["BBB", 1.4, 1e10]] as const) {
    let p = 50_000;
    dates.forEach((d, i) => {
      if (i > 0) p *= 1 + beta * (idx[i]! / idx[i - 1]! - 1);
      rows.push(`${d},${sym},${Math.round(p)},${p.toFixed(4)},${value}`);
    });
  }
  writeFileSync(join(dir, "vn30_stocks.csv"), rows.join("\n") + "\n");
  writeFileSync(
    join(dir, "vn30_universe.csv"),
    "symbol,exchange,icb_code,sector,list_source,fetched_at\nBBB,HOSE,9537,Công nghệ,test,2026-12-02T10:00:00Z\nAAA,HOSE,8355,Ngân hàng,test,2026-12-02T10:00:00Z\n",
  );
  writeFileSync(join(dir, "usdvnd.csv"), "date,ticker,close\n2026-12-01,USDVND,25000\n");
  writeFileSync(
    join(dir, "vn30_fundamentals.csv"),
    "symbol,as_of,pe,eps,market_cap,dividend_yield,shares_outstanding,foreign_ownership,sales_ttm,net_profit_ttm,source\nAAA,2026-12-02,8.5,3000,1e14,0.04,1e9,0.2,5e13,1e13,fireant\n",
  );
  writeFileSync(
    join(dir, "sentiment_headlines.csv"),
    // tin "mới" = hôm nay (sự kiện K4 lấy tin trong 3 ngày theo đồng hồ thật), tin cũ = đầu năm
    `date,channel,source,headline,link\n${TODAY},tai-chinh,vnexpress,"AAA công bố kết quả, lãi tăng",https://example.com/a1\n${TODAY},tai-chinh,vnexpress,"AAAB không liên quan",https://example.com/x\n2026-01-01,tai-chinh,vnexpress,"AAA tin cũ",https://example.com/a0\n`,
  );
}

interface TestUser { id: string; token: string }
let userA: TestUser;
let userB: TestUser;
let userC: TestUser;

async function createUser(username: string): Promise<TestUser> {
  const res = await pool.query("INSERT INTO app_user (username, password_hash) VALUES ($1, $2) RETURNING id", [username, hashPassword("pw-k3-123")]);
  const id = (res.rows[0] as { id: string }).id;
  const login = await app.inject({ method: "POST", url: "/api/auth/login", payload: { username, password: "pw-k3-123" } });
  expect(login.statusCode).toBe(200);
  return { id, token: (login.json() as { token: string }).token };
}
const auth = (u: TestUser) => ({ authorization: `Bearer ${u.token}` });
function answersAt(idx: number): Record<string, string> {
  const out: Record<string, string> = {};
  for (const q of INVESTOR_QUESTIONS) out[q.id] = q.options[Math.min(idx, q.options.length - 1)]!.id;
  return out;
}
const screen = async (u: TestUser, a = app): Promise<StockScreenResponse> => {
  const res = await a.inject({ method: "GET", url: "/api/stock-screen", headers: auth(u) });
  expect(res.statusCode).toBe(200);
  return StockScreenResponseSchema.parse(res.json());
};

beforeAll(async () => {
  process.env.APP_TOKEN_SECRET = SECRET;
  tmpData = mkdtempSync(join(tmpdir(), "si-k3-"));
  emptyDir = mkdtempSync(join(tmpdir(), "si-k3-empty-"));
  writeSynthetic(tmpData);
  adminPool = new Pool({ connectionString: ADMIN_URL });
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.query(`CREATE DATABASE ${TEST_DB}`);
  const created = createDb(TEST_URL);
  pool = created.pool;
  await migrate(created.db, { migrationsFolder: "./drizzle" });
  app = buildApp(created.db, { dataDir: tmpData });
  emptyApp = buildApp(created.db, { dataDir: emptyDir });
  userA = await createUser("k3-a");
  userB = await createUser("k3-b");
  userC = await createUser("k3-c");
  for (const [u, i] of [[userA, 4], [userB, 4]] as const) {
    const r = await app.inject({ method: "PUT", url: "/api/investor-profile", headers: auth(u), payload: { answers: answersAt(i) } });
    expect(r.statusCode).toBe(200);
  }
  // A giữ AAA (mã có giá snapshot) → ngành Ngân hàng 100% phần cổ phiếu của A
  const g = await pool.query("INSERT INTO asset_group (user_id, name) VALUES ($1, 'CK') RETURNING id", [userA.id]);
  const cls = await pool.query("SELECT id FROM asset_class ORDER BY id LIMIT 1");
  const item = await pool.query(
    "INSERT INTO asset_item (group_id, class_id, name, currency, meta) VALUES ($1, $2, 'AAA', 'VND', '{\"symbol\":\"AAA\"}'::jsonb) RETURNING id",
    [(g.rows[0] as { id: number }).id, (cls.rows[0] as { id: number }).id],
  );
  await pool.query("INSERT INTO transaction (item_id, type, qty, price, date) VALUES ($1, 'buy', 100, 50000, now() - interval '3 days')", [
    (item.rows[0] as { id: number }).id,
  ]);
  await pool.query("INSERT INTO price_snapshot (symbol, ts, price, source) VALUES ('AAA', now() - interval '1 day', 52000, 'test')");
}, 60_000);

afterAll(async () => {
  await app.close();
  await emptyApp.close();
  await pool.end();
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.end();
  rmSync(tmpData, { recursive: true, force: true });
  rmSync(emptyDir, { recursive: true, force: true });
  delete process.env.APP_TOKEN_SECRET;
}, 30_000);

describe("GET /api/stock-screen", () => {
  it("không token → 401", async () => {
    expect((await app.inject({ method: "GET", url: "/api/stock-screen" })).statusCode).toBe(401);
  });
  it("chưa hồ sơ → 404 + hướng dẫn #/profile", async () => {
    const res = await app.inject({ method: "GET", url: "/api/stock-screen", headers: auth(userC) });
    expect(res.statusCode).toBe(404);
    expect(JSON.stringify(res.json())).toContain("#/profile");
  });
  it("chưa có file dữ liệu → 503 + lệnh lấy dữ liệu", async () => {
    const res = await emptyApp.inject({ method: "GET", url: "/api/stock-screen", headers: auth(userA) });
    expect(res.statusCode).toBe(503);
    expect(JSON.stringify(res.json())).toContain("fetch-vn30-universe.ts");
  });
  it("200: thứ tự A→Z, nhãn + lý do, ngưỡng theo bậc, trùng ngành theo khoản của CHÍNH user", async () => {
    const a = await screen(userA);
    expect(a.profile.band.id).toBe("chu_dong");
    expect(a.items.map((i) => i.symbol)).toEqual(["AAA", "BBB"]);
    expect(a.thresholds).toMatchObject({ drawdownLimit: 0.5, betaLimit: 1.5 });
    const [aaa, bbb] = a.items as [StockScreenResponse["items"][number], StockScreenResponse["items"][number]];
    expect(aaa.label).toBe("trong_nguong");
    expect(aaa.inMyPortfolio).toBe(true);
    expect(aaa.notes.join(" ")).toContain("Ngành Ngân hàng đã chiếm 100%");
    expect(bbb.label).toBe("vuot_nguong"); // thanh khoản 10 tỷ < 20 tỷ
    expect(a.mySectorShares).toEqual([{ sector: "Ngân hàng", share: 1 }]);
    expect(a.data).toMatchObject({ listSource: "test", lastDate: "2026-12-02", universeSize: 2 });
    expect(a.disclaimer).toContain("không phải tư vấn đầu tư");
    // B cùng bậc nhưng không giữ mã nào → không có lưu ý trùng ngành, inMyPortfolio false
    const b = await screen(userB);
    expect(b.mySectorShares).toEqual([]);
    expect(b.items.every((i) => !i.inMyPortfolio && i.notes.length === 0)).toBe(true);
  });
  it("không nhận userId từ query: B hỏi kèm userId của A vẫn ra dữ liệu của B", async () => {
    const res = await app.inject({ method: "GET", url: `/api/stock-screen?userId=${userA.id}`, headers: auth(userB) });
    expect(res.statusCode).toBe(200);
    expect((res.json() as StockScreenResponse).mySectorShares).toEqual([]);
  });
  it("hồ sơ Bảo thủ → không mã nào trong ngưỡng + câu tóm tắt trung tính", async () => {
    expect((await app.inject({ method: "PUT", url: "/api/investor-profile", headers: auth(userB), payload: { answers: answersAt(0) } })).statusCode).toBe(200);
    const b = await screen(userB);
    expect(b.profile.band.id).toBe("bao_thu");
    expect(b.counts.trong_nguong).toBe(0);
    expect(b.summaryNote).toContain("#/channels");
  });
});

describe("K2 — GET /api/stock/:symbol", () => {
  it("401 / 400 / 404 / 200: dữ kiện có nguồn, vị thế của CHÍNH user, so hồ sơ, tin khớp từ nguyên", async () => {
    expect((await app.inject({ method: "GET", url: "/api/stock/AAA" })).statusCode).toBe(401);
    expect((await app.inject({ method: "GET", url: "/api/stock/a%20b", headers: auth(userA) })).statusCode).toBe(400);
    expect((await app.inject({ method: "GET", url: "/api/stock/ZZZ", headers: auth(userA) })).statusCode).toBe(404);
    const res = await app.inject({ method: "GET", url: "/api/stock/aaa", headers: auth(userA) });
    expect(res.statusCode).toBe(200);
    const d = StockDetailResponseSchema.parse(res.json());
    expect(d.symbol).toBe("AAA");
    expect(d.facts.fundamentals).toMatchObject({ pe: 8.5, asOf: "2026-12-02" });
    expect(d.facts.price.date).toBe("2026-12-02");
    expect(d.position.held).toBe(true);
    expect(d.position.qty).toBe(100);
    expect(d.profileFit?.label).toBe("trong_nguong");
    expect(d.news.map((n) => n.link)).toEqual(["https://example.com/a1", "https://example.com/a0"]); // "AAAB" không khớp
    expect(d.disclaimer).toContain("Không giá mục tiêu");
    const b = StockDetailResponseSchema.parse((await app.inject({ method: "GET", url: "/api/stock/AAA", headers: auth(userB) })).json());
    expect(b.position.held).toBe(false); // không thấy vị thế của A
  });
});

describe("K4 — /api/watchlist", () => {
  it("thêm / sửa giữ ghi chú / 404 ngoài VN30 / sự kiện tin + giá / tách user / xoá", async () => {
    expect((await app.inject({ method: "GET", url: "/api/watchlist" })).statusCode).toBe(401);
    const put = (u: TestUser, s: string, payload: object) => app.inject({ method: "PUT", url: `/api/watchlist/${s}`, headers: auth(u), payload });
    expect((await put(userA, "aaa", { note: "lý do của tôi", alertPct: 1 })).statusCode).toBe(200);
    expect((await put(userA, "AAA", { alertPct: 1.5 })).json()).toMatchObject({ note: "lý do của tôi", alertPct: 1.5 });
    expect((await put(userA, "ZZZ", {})).statusCode).toBe(404);
    expect((await put(userA, "AAA", { alertPct: 99 })).statusCode).toBe(400);
    const w = WatchlistResponseSchema.parse((await app.inject({ method: "GET", url: "/api/watchlist", headers: auth(userA) })).json());
    expect(w.items.map((i) => i.symbol)).toEqual(["AAA"]);
    // phiên cuối dữ liệu tổng hợp: AAA = β 0,5 × ±1% → |Δ| 0,5% < 1,5% → không có sự kiện giá; tin trong 3 ngày → có
    expect(w.events.filter((e) => e.kind === "gia")).toHaveLength(0);
    expect(w.events.filter((e) => e.kind === "tin").map((e) => e.link)).toEqual(["https://example.com/a1"]);
    expect((await put(userA, "AAA", { alertPct: 1 })).statusCode).toBe(200); // vẫn 0,5% < 1%
    const b = WatchlistResponseSchema.parse((await app.inject({ method: "GET", url: "/api/watchlist", headers: auth(userB) })).json());
    expect(b.items).toEqual([]);
    expect((await app.inject({ method: "DELETE", url: "/api/watchlist/AAA", headers: auth(userB) })).statusCode).toBe(404);
    expect((await app.inject({ method: "DELETE", url: "/api/watchlist/AAA", headers: auth(userA) })).statusCode).toBe(204);
    expect((await app.inject({ method: "DELETE", url: "/api/watchlist/AAA", headers: auth(userA) })).statusCode).toBe(404);
  });
});
