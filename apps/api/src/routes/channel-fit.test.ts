// Test K1b — GET /api/channel-fit: 401/404 (hướng dẫn #/profile)/200, scope user, 2 hồ sơ khác band → nhãn khác,
// ràng buộc loại, GRI chỉ là ngữ cảnh (stale/thiếu/tắt → không thêm + lý do), deny-list.
// Dữ liệu giá TỔNG HỢP trong thư mục tạm (dataDir) — KHÔNG đọc research/data thật.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { ChannelFitResponseSchema, type ChannelFitResponse } from "@smart-invest/shared";
import { CHANNELS, INVESTOR_QUESTIONS, SAVINGS_RATES } from "@smart-invest/backtest";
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
const SECRET = "test-secret-for-k1b-channel-fit";

let adminPool: Pool;
let pool: Pool;
let app: Awaited<ReturnType<typeof buildApp>>;
let tmpData = "";

let griValue: number | null = 20;
let griStale = false;
const griSnapshot = async (): Promise<GriSnapshot> =>
  griValue === null
    ? { gri: null, ts: null }
    : { gri: griValue, ts: "2026-12-02T00:00:00Z", date: "2026-12-02", stale: griStale };

/** CSV tổng hợp: ngày làm việc 2020-01-02 → 2025-12-31, giá xác định (không ngẫu nhiên). */
function writeSynthetic(dir: string): void {
  const dates: string[] = [];
  for (let t = Date.UTC(2020, 0, 2); t <= Date.UTC(2025, 11, 31); t += 86400000) {
    const wd = new Date(t).getUTCDay();
    if (wd !== 0 && wd !== 6) dates.push(new Date(t).toISOString().slice(0, 10));
  }
  const series: Record<string, [string, (i: number) => number]> = {
    "usdvnd.csv": ["USDVND", (i) => 23000 + i * 0.5],
    "gold_gc.csv": ["GC=F", (i) => 1500 * (1 + 0.0003 * i) * (1 + 0.05 * Math.sin(i / 40))],
    "btc_usd.csv": ["BTC", (i) => 8000 * Math.exp(0.0008 * i + 0.9 * Math.sin(i / 90)) * (1 + 0.04 * Math.sin(i * 2.3))],
    "vn30.csv": ["VN30", (i) => 900 * (1 + 0.0004 * i) * (1 + 0.15 * Math.sin(i / 150)) * (1 + 0.012 * Math.sin(i * 1.9))],
  };
  for (const [file, [ticker, f]] of Object.entries(series)) {
    const lines = ["date,ticker,close,open,high,low,volume"];
    dates.forEach((d, i) => {
      const c = f(i);
      lines.push(`${d},${ticker},${c},${c},${c},${c},1000`);
    });
    writeFileSync(join(dir, file), lines.join("\n") + "\n");
  }
}

interface TestUser {
  id: string;
  token: string;
}
let userA: TestUser;
let userB: TestUser;
let userC: TestUser;

async function createUser(username: string): Promise<TestUser> {
  const res = await pool.query("INSERT INTO app_user (username, password_hash) VALUES ($1, $2) RETURNING id", [
    username,
    hashPassword("pw-k1b-123"),
  ]);
  const id = (res.rows[0] as { id: string }).id;
  const login = await app.inject({ method: "POST", url: "/api/auth/login", payload: { username, password: "pw-k1b-123" } });
  expect(login.statusCode).toBe(200);
  return { id, token: (login.json() as { token: string }).token };
}

beforeAll(async () => {
  process.env.APP_TOKEN_SECRET = SECRET;
  tmpData = mkdtempSync(join(tmpdir(), "si-k1b-"));
  writeSynthetic(tmpData);
  adminPool = new Pool({ connectionString: ADMIN_URL });
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.query(`CREATE DATABASE ${TEST_DB}`);
  const created = createDb(TEST_URL);
  pool = created.pool;
  await migrate(created.db, { migrationsFolder: "./drizzle" });
  app = buildApp(created.db, { dataDir: tmpData, investorProfile: { griSnapshot } });
  userA = await createUser("k1b-a");
  userB = await createUser("k1b-b");
  userC = await createUser("k1b-c");
}, 60_000);

afterAll(async () => {
  await app.close();
  await pool.end();
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.end();
  rmSync(tmpData, { recursive: true, force: true });
  delete process.env.APP_TOKEN_SECRET;
}, 30_000);

function answersAt(idx: number): Record<string, string> {
  const out: Record<string, string> = {};
  for (const q of INVESTOR_QUESTIONS) out[q.id] = q.options[Math.min(idx, q.options.length - 1)]!.id;
  return out;
}
const auth = (u: TestUser) => ({ authorization: `Bearer ${u.token}` });
const put = (u: TestUser, payload: unknown) =>
  app.inject({ method: "PUT", url: "/api/investor-profile", headers: auth(u), payload: payload as object });
const fit = async (u: TestUser): Promise<ChannelFitResponse> => {
  const res = await app.inject({ method: "GET", url: "/api/channel-fit", headers: auth(u) });
  expect(res.statusCode).toBe(200);
  return ChannelFitResponseSchema.parse(res.json());
};
const labels = (b: ChannelFitResponse) => Object.fromEntries(b.items.map((i) => [i.id, i.fit]));

describe("GET /api/channel-fit — auth + 404", () => {
  it("không token → 401", async () => {
    expect((await app.inject({ method: "GET", url: "/api/channel-fit" })).statusCode).toBe(401);
  });
  it("chưa có hồ sơ → 404 + hướng dẫn làm bảng hỏi tại #/profile", async () => {
    const res = await app.inject({ method: "GET", url: "/api/channel-fit", headers: auth(userC) });
    expect(res.statusCode).toBe(404);
    expect(JSON.stringify(res.json())).toContain("#/profile");
  });
});

describe("GET /api/channel-fit — 200", () => {
  it("6 loại đúng THỨ TỰ cố định, đúng schema, disclaimer cố định, số đo từ dữ liệu tạm", async () => {
    expect((await put(userA, { answers: answersAt(0) })).statusCode).toBe(200); // Bảo thủ
    const b = await fit(userA);
    expect(b.items.map((i) => i.id)).toEqual(CHANNELS.map((c) => c.id));
    expect(b.profile.band.id).toBe("bao_thu");
    expect(b.profile.volTolerance).toBe(0.05); // câu bien_do_nam option đầu = 5%
    expect(b.limits.drawdownLimit).toBe(0.05);
    expect(b.limits.volLimit).toBe(0.05);
    expect(b.disclaimer).toBe("Thông tin tham khảo về đặc tính từng LOẠI kênh, không phải tư vấn đầu tư; quá khứ không đảm bảo tương lai.");
    expect(b.staticUpdatedAt).toBe("2026-12-03");
    const crypto = b.items.find((i) => i.id === "crypto")!;
    expect(crypto.measure.measured).toBe(true);
    expect(crypto.measure.maxDrawdown!).toBeGreaterThan(0.3);
    expect(crypto.measure.period).toEqual({ startDate: "2020-01-02", endDate: "2025-12-31" });
    expect(b.items.find((i) => i.id === "quy_trai_phieu")!.measure.measured).toBe(false);
    expect(b.items.find((i) => i.id === "tien_gui")!.measure.volAnn).toBe(0);
    for (const i of b.items) expect(i.reasons.length).toBeGreaterThan(0);
  });

  it("scope theo user: C vẫn 404 dù A đã có hồ sơ; không nhận userId từ query", async () => {
    const res = await app.inject({ method: "GET", url: `/api/channel-fit?userId=${userA.id}`, headers: auth(userC) });
    expect(res.statusCode).toBe(404);
  });

  it("hai hồ sơ khác band (Bảo thủ vs Chủ động) → nhãn khác nhau, có lý do", async () => {
    expect((await put(userB, { answers: answersAt(4), griTiltEnabled: true })).statusCode).toBe(200); // Chủ động, ">30%" → không có số vol; bật GRI (mặc định tắt)
    const a = await fit(userA);
    const b = await fit(userB);
    expect(b.profile.band.id).toBe("chu_dong");
    expect(b.profile.volTolerance).toBeNull();
    expect(b.limits.volLimit).toBeNull();
    expect(labels(a)).not.toEqual(labels(b));
    // Bảo thủ trả lời "cần rút tiền thường xuyên" → tiền gửi khóa kỳ hạn bị hạ một bậc (kèm lý do)
    expect(labels(a).tien_gui).toBe("can_nhac");
    expect(a.items.find((i) => i.id === "tien_gui")!.reasons.join(" ")).toContain("khóa kỳ hạn");
    expect(labels(b).tien_gui).toBe("khop");
    expect(labels(a).crypto).toBe("loai_theo_rang_buoc"); // Bảo thủ trả lời "không muốn sở hữu crypto"
    expect(labels(b).crypto).not.toBe("loai_theo_rang_buoc");
    expect(["khop", "can_nhac"]).toContain(labels(b).vang);
    const reasons = b.items.find((i) => i.id === "vang")!.reasons.join(" ");
    expect(reasons).toContain("ngưỡng 50% của bậc Chủ động");
    expect(reasons).not.toContain("Biến động năm"); // không có số vol → bỏ kiểm
  });

  it("ràng buộc 'không crypto' → crypto loại theo lựa chọn (không phải lệch)", async () => {
    expect((await put(userB, { answers: answersAt(4), constraints: ["không crypto"] })).statusCode).toBe(200);
    const b = await fit(userB);
    expect(labels(b).crypto).toBe("loai_theo_rang_buoc");
    expect(b.profile.constraints).toContain("không crypto");
    expect((await put(userB, { answers: answersAt(4) })).statusCode).toBe(200);
  });
});

describe("GET /api/channel-fit — GRI chỉ là ngữ cảnh", () => {
  it("GRI Nguy cơ cao + còn mới: có ngữ cảnh, NHÃN và reasons y hệt GRI thấp", async () => {
    griValue = 20;
    griStale = false;
    const low = await fit(userB);
    expect(low.gri.contextApplied).toBe(true); // GRI dùng được, nhưng band thấp → không có dòng ngữ cảnh nào
    expect(low.items.every((i) => i.context.length === 0)).toBe(true);
    griValue = 60;
    const high = await fit(userB);
    expect(high.gri.bandId).toBe("nguy_co_cao");
    expect(high.gri.contextApplied).toBe(true);
    expect(high.gri.note).toBeNull();
    expect(high.items.some((i) => i.context.some((c) => c.includes("GRI hiện ở Nguy cơ cao")))).toBe(true);
    expect(labels(high)).toEqual(labels(low));
    expect(high.items.map((i) => i.reasons)).toEqual(low.items.map((i) => i.reasons));
    griValue = 20;
  });

  it("GRI stale → không thêm ngữ cảnh + ghi lý do; nhãn không đổi", async () => {
    griValue = 60;
    griStale = true;
    const b = await fit(userB);
    expect(b.gri.stale).toBe(true);
    expect(b.gri.contextApplied).toBe(false);
    expect(b.gri.note).toContain("đã cũ");
    expect(b.items.every((i) => i.context.length === 0)).toBe(true);
    griStale = false;
    griValue = 20;
  });

  it("GRI thiếu → ghi lý do; hồ sơ tắt điều chỉnh GRI → không thêm + lý do", async () => {
    griValue = null;
    const missing = await fit(userB);
    expect(missing.gri.contextApplied).toBe(false);
    expect(missing.gri.note).toContain("Chưa có dữ liệu GRI");
    griValue = 60;
    expect((await put(userB, { answers: answersAt(4), griTiltEnabled: false })).statusCode).toBe(200);
    const off = await fit(userB);
    expect(off.gri.contextApplied).toBe(false);
    expect(off.gri.note).toContain("tắt");
    expect(off.items.every((i) => i.context.length === 0)).toBe(true);
    expect((await put(userB, { answers: answersAt(4) })).statusCode).toBe(200);
    griValue = 20;
  });
});

describe("GET /api/channel-fit — deny-list toàn response", () => {
  it("không từ khuyến nghị giao dịch, không tên ngân hàng/mã/sản phẩm (kể cả GRI cao)", async () => {
    griValue = 60;
    const banned = /(?<![\p{L}])(mua|bán|nên|khuyến nghị|khuyên|tốt nhất|nắm giữ)(?![\p{L}])/iu;
    const names = [...SAVINGS_RATES.map((r) => r.bank), "BTC", "Bitcoin", "VNINDEX", "GC=F", "SJC", "USDVND", "E1VFVN30", "Binance"];
    for (const u of [userA, userB]) {
      const text = JSON.stringify(await fit(u));
      expect(banned.test(text)).toBe(false);
      for (const n of names) expect(text.toLowerCase()).not.toContain(n.toLowerCase());
    }
    griValue = 20;
  });
});
