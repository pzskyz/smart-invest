// Test J5a — hồ sơ nhà đầu tư + "Phân bổ của TÔI": CRUD, scope user, validate,
// history, xoá thật, nghiêng GRI bật/tắt, deny-list. DB test duy nhất mỗi lượt.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import {
  InvestorProfileResponseSchema,
  MyAllocationResponseSchema,
} from "@smart-invest/shared";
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
const SECRET = "test-secret-for-j5a-investor-profile";

let adminPool: Pool;
let pool: Pool;
let app: Awaited<ReturnType<typeof buildApp>>;

// GRI giả lập — test đổi giá trị để kiểm tilt cao/thấp/stale/thiếu.
let griValue: number | null = 20;
let griStale = false;
const griSnapshot = async (): Promise<GriSnapshot> =>
  griValue === null
    ? { gri: null, ts: null }
    : { gri: griValue, ts: "2026-12-02T00:00:00Z", date: "2026-12-02", stale: griStale };

interface TestUser {
  id: string;
  token: string;
}
let userA: TestUser;
let userB: TestUser;

async function createUser(username: string): Promise<TestUser> {
  const res = await pool.query(
    "INSERT INTO app_user (username, password_hash) VALUES ($1, $2) RETURNING id",
    [username, hashPassword("pw-j5a-123")],
  );
  const id = (res.rows[0] as { id: string }).id;
  const login = await app.inject({
    method: "POST",
    url: "/api/auth/login",
    payload: { username, password: "pw-j5a-123" },
  });
  expect(login.statusCode).toBe(200);
  return { id, token: (login.json() as { token: string }).token };
}

beforeAll(async () => {
  process.env.APP_TOKEN_SECRET = SECRET;
  adminPool = new Pool({ connectionString: ADMIN_URL });
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.query(`CREATE DATABASE ${TEST_DB}`);
  const created = createDb(TEST_URL);
  pool = created.pool;
  await migrate(created.db, { migrationsFolder: "./drizzle" });
  app = buildApp(created.db, { investorProfile: { griSnapshot } });
  userA = await createUser("j5a-user-a");
  userB = await createUser("j5a-user-b");
}, 60_000);

afterAll(async () => {
  await app.close();
  await pool.end();
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.end();
  delete process.env.APP_TOKEN_SECRET;
}, 30_000);

/** Mọi câu chọn option thứ idx (clamp) → điểm dự đoán được. */
function answersAt(idx: number): Record<string, string> {
  const out: Record<string, string> = {};
  for (const q of INVESTOR_QUESTIONS) {
    out[q.id] = q.options[Math.min(idx, q.options.length - 1)]!.id;
  }
  return out;
}
const auth = (u: TestUser) => ({ authorization: `Bearer ${u.token}` });
const put = (u: TestUser, payload: unknown) =>
  app.inject({ method: "PUT", url: "/api/investor-profile", headers: auth(u), payload: payload as object });
const get = (u: TestUser, url: string) => app.inject({ method: "GET", url, headers: auth(u) });

async function count(table: string, userId: string): Promise<number> {
  const r = await pool.query(`SELECT count(*)::int AS n FROM ${table} WHERE user_id = $1`, [userId]);
  return (r.rows[0] as { n: number }).n;
}

describe("auth", () => {
  it("không token → 401 trên cả 5 route", async () => {
    for (const [method, url] of [
      ["GET", "/api/investor-profile/questions"],
      ["GET", "/api/investor-profile"],
      ["PUT", "/api/investor-profile"],
      ["DELETE", "/api/investor-profile"],
      ["GET", "/api/my-allocation"],
    ] as const) {
      const res = await app.inject({ method, url, payload: method === "PUT" ? {} : undefined });
      expect(res.statusCode, `${method} ${url}`).toBe(401);
    }
  });
});

describe("GET /api/investor-profile/questions", () => {
  it("trả bộ 10 câu J1 + bậc + disclaimer", async () => {
    const res = await get(userA, "/api/investor-profile/questions");
    expect(res.statusCode).toBe(200);
    const body = res.json() as { questions: unknown[]; bands: unknown[]; disclaimer: string };
    expect(body.questions).toHaveLength(10);
    expect(body.bands).toHaveLength(5);
    expect(body.disclaimer).toContain("KHÔNG phải tư vấn đầu tư");
  });
});

describe("chưa có hồ sơ", () => {
  it("GET profile → 404; GET my-allocation → 404 có hướng dẫn", async () => {
    expect((await get(userA, "/api/investor-profile")).statusCode).toBe(404);
    const res = await get(userA, "/api/my-allocation");
    expect(res.statusCode).toBe(404);
    expect((res.json() as { hint: string }).hint).toContain("PUT /api/investor-profile");
  });
});

describe("PUT validate", () => {
  it("đáp án lạ / thiếu câu / câu lạ / ràng buộc lạ / field thừa → 400 và KHÔNG lưu", async () => {
    const good = answersAt(2);
    const firstQ = INVESTOR_QUESTIONS[0]!.id;
    const missing = { ...good };
    delete missing[firstQ];
    const cases: Array<[string, unknown]> = [
      ["option lạ", { answers: { ...good, [firstQ]: "khong_ton_tai" } }],
      ["thiếu câu", { answers: missing }],
      ["câu lạ", { answers: { ...good, cau_la: "x" } }],
      ["ràng buộc lạ", { answers: good, constraints: ["không gì cả"] }],
      ["field thừa", { answers: good, bandId: "chu_dong" }],
      ["thiếu answers", {}],
      ["tilt sai kiểu", { answers: good, griTiltEnabled: "yes" }],
    ];
    for (const [name, payload] of cases) {
      const res = await put(userA, payload);
      expect(res.statusCode, name).toBe(400);
    }
    expect(await count("investor_profile", userA.id)).toBe(0);
    expect(await count("investor_profile_history", userA.id)).toBe(0);
  });
});

describe("CRUD + history + scope", () => {
  it("PUT lưu + chấm bằng scoreProfile; GET trả đúng; response khớp schema", async () => {
    const res = await put(userA, { answers: answersAt(2) }); // 9*3 + 3 = 30 → Cân bằng
    expect(res.statusCode).toBe(200);
    const body = InvestorProfileResponseSchema.parse(res.json());
    expect(body.score).toBe(30);
    expect(body.band.id).toBe("can_bang");
    expect(body.griTiltEnabled).toBe(false); // hồ sơ mới: mặc định TẮT nghiêng GRI (03/12)
    expect(body.scoreRange).toEqual({ min: 27, max: 34 });
    const got = await get(userA, "/api/investor-profile");
    expect(got.statusCode).toBe(200);
    expect(InvestorProfileResponseSchema.parse(got.json()).band.id).toBe("can_bang");
  });

  it("PUT lần 2 = upsert (vẫn 1 hồ sơ) + thêm 1 dòng history; ràng buộc suy ra từ đáp án + bổ sung", async () => {
    const answers = answersAt(4);
    answers.rang_buoc = "khong_crypto";
    const res = await put(userA, { answers, constraints: ["không cổ phiếu đơn lẻ"], griTiltEnabled: false });
    expect(res.statusCode).toBe(200);
    const body = InvestorProfileResponseSchema.parse(res.json());
    expect(body.band.id).toBe("chu_dong");
    expect([...body.constraints].sort()).toEqual(["không crypto", "không cổ phiếu đơn lẻ"].sort());
    expect(body.griTiltEnabled).toBe(false);

    expect(await count("investor_profile", userA.id)).toBe(1);
    const hist = await pool.query(
      "SELECT action, band_id, answers FROM investor_profile_history WHERE user_id = $1 ORDER BY id",
      [userA.id],
    );
    expect(hist.rows.map((r) => (r as { action: string }).action)).toEqual(["upsert", "upsert"]);
    expect((hist.rows[1] as { band_id: string }).band_id).toBe("chu_dong");
    expect((hist.rows[1] as { answers: Record<string, string> }).answers.rang_buoc).toBe("khong_crypto");
  });

  it("scope: user khác KHÔNG đọc/xoá được hồ sơ của A", async () => {
    expect((await get(userB, "/api/investor-profile")).statusCode).toBe(404);
    expect((await get(userB, "/api/my-allocation")).statusCode).toBe(404);
    const del = await app.inject({ method: "DELETE", url: "/api/investor-profile", headers: auth(userB) });
    expect(del.statusCode).toBe(404);
    expect(await count("investor_profile", userA.id)).toBe(1); // vẫn còn
    // B lưu hồ sơ riêng không ảnh hưởng A
    expect((await put(userB, { answers: answersAt(0) })).statusCode).toBe(200);
    const a = InvestorProfileResponseSchema.parse((await get(userA, "/api/investor-profile")).json());
    expect(a.band.id).toBe("chu_dong");
    const b = InvestorProfileResponseSchema.parse((await get(userB, "/api/investor-profile")).json());
    expect(b.band.id).toBe("bao_thu");
  });

  it("DELETE xoá THẬT dòng + ghi history 'delete' KHÔNG kèm answers; xoá lần 2 → 404", async () => {
    const res = await app.inject({ method: "DELETE", url: "/api/investor-profile", headers: auth(userB) });
    expect(res.statusCode).toBe(200);
    expect(await count("investor_profile", userB.id)).toBe(0);
    expect((await get(userB, "/api/investor-profile")).statusCode).toBe(404);

    const hist = await pool.query(
      "SELECT action, answers, band_id FROM investor_profile_history WHERE user_id = $1 ORDER BY id",
      [userB.id],
    );
    const last = hist.rows[hist.rows.length - 1] as { action: string; answers: unknown; band_id: unknown };
    expect(last.action).toBe("delete");
    expect(last.answers).toBeNull();
    expect(last.band_id).toBeNull();

    const again = await app.inject({ method: "DELETE", url: "/api/investor-profile", headers: auth(userB) });
    expect(again.statusCode).toBe(404);
  });

  it("griTiltEnabled: hồ sơ mới mặc định TẮT; PUT không gửi cờ → giữ lựa chọn đã lưu", async () => {
    expect((await put(userA, { answers: answersAt(2) })).json().griTiltEnabled).toBe(false);
    expect((await put(userA, { answers: answersAt(2), griTiltEnabled: true })).json().griTiltEnabled).toBe(true);
    expect((await put(userA, { answers: answersAt(2) })).json().griTiltEnabled).toBe(true);
    // cờ chỉ báo bối cảnh: mặc định tắt, bật rồi PUT không gửi → giữ; PUT cờ GRI không reset cờ này
    expect((await put(userA, { answers: answersAt(2) })).json().contextTiltEnabled).toBe(false);
    expect((await put(userA, { answers: answersAt(2), contextTiltEnabled: true })).json().contextTiltEnabled).toBe(true);
    expect((await put(userA, { answers: answersAt(2), griTiltEnabled: false })).json().contextTiltEnabled).toBe(true);
  });
});

describe("GET /api/my-allocation", () => {
  const DENY_NAMES = ["vcb", "fpt", "ssi", "vndirect", "fireant", "quỹ mở", "etf", "bảo hiểm nhân thọ", "fmarket", "vinamilk", "hoà phát", "hòa phát"];
  // mua / bán / khuyến nghị đứng riêng như một từ (kể cả dấu tiếng Việt)
  const DENY_ACTION = /(?<![\p{L}\p{N}_])(mua|bán|khuyến nghị)(?![\p{L}\p{N}_])/u;

  async function allocation(u: TestUser) {
    const res = await get(u, "/api/my-allocation");
    expect(res.statusCode).toBe(200);
    return { raw: res.body, body: MyAllocationResponseSchema.parse(res.json()) };
  }
  const sum = (w: Array<{ weight: number }>) => w.reduce((s, x) => s + x.weight, 0);

  it("GRI cao + tilt bật → có nghiêng, mỗi điều chỉnh có lý do, tổng = 100", async () => {
    await put(userA, { answers: answersAt(2), griTiltEnabled: true }); // Cân bằng, tilt bật
    griValue = 80; // Khủng hoảng
    griStale = false;
    const { body } = await allocation(userA);
    expect(body.profile.band.id).toBe("can_bang");
    expect(body.tilt.gri.bandId).toBe("khung_hoang");
    expect(body.tilt.applied).toBe(true);
    expect(body.tilt.adjustments.length).toBeGreaterThan(0);
    for (const a of body.tilt.adjustments) expect(a.reason.length).toBeGreaterThan(10);
    expect(Math.abs(sum(body.tilt.adjustedWeights) - 100)).toBeLessThan(0.01);
    const vnOrig = body.tilt.originalWeights.find((w) => w.assetClass === "co_phieu_vn")!.weight;
    const vnAdj = body.tilt.adjustedWeights.find((w) => w.assetClass === "co_phieu_vn")!.weight;
    expect(vnAdj).toBeLessThan(vnOrig);
    // template J2 + nhãn bắt buộc + why cho mọi con số
    expect(body.template.ranges).toHaveLength(5);
    expect(body.template.pastLabel).toContain("không cam kết");
    expect(body.template.assumptions.length).toBeGreaterThan(0);
    expect(body.template.limitations.length).toBeGreaterThan(0);
    expect(body.template.perClass.length).toBe(body.template.weights.length);
    // lớp tiền gửi lãi cố định không biến động → Sharpe null (không phải số khổng lồ)
    expect(body.template.perClass.find((c) => c.assetClass === "tien_gui")?.metrics.sharpe).toBeNull();
    expect(body.why.length).toBeGreaterThanOrEqual(8);
    expect(body.disclaimer).toContain("KHÔNG phải tư vấn đầu tư");
  });

  it("tắt tilt (griTiltEnabled=false) → KHÔNG nghiêng dù GRI cao", async () => {
    await put(userA, { answers: answersAt(2), griTiltEnabled: false });
    griValue = 80;
    const { body } = await allocation(userA);
    expect(body.tilt.enabled).toBe(false);
    expect(body.tilt.applied).toBe(false);
    expect(body.tilt.adjustments).toEqual([]);
    expect(body.tilt.adjustedWeights).toEqual(body.tilt.originalWeights);
    expect(body.tilt.reasons.join(" ")).toContain("TẮT");
  });

  it("GRI thấp / stale / thiếu dữ liệu → KHÔNG nghiêng", async () => {
    await put(userA, { answers: answersAt(2), griTiltEnabled: true });
    griValue = 20; griStale = false; // An toàn
    expect((await allocation(userA)).body.tilt.applied).toBe(false);

    griValue = 80; griStale = true; // dữ liệu cũ
    const stale = (await allocation(userA)).body.tilt;
    expect(stale.applied).toBe(false);
    expect(stale.gri.stale).toBe(true);

    griValue = null; // không có dữ liệu GRI
    const none = (await allocation(userA)).body.tilt;
    expect(none.applied).toBe(false);
    expect(none.gri.value).toBeNull();
    expect(none.gri.bandId).toBeNull();
    griValue = 20; griStale = false;
  });

  it("ràng buộc 'không crypto' → lớp crypto bị loại khỏi trọng số", async () => {
    const answers = answersAt(3);
    answers.rang_buoc = "khong_crypto";
    await put(userA, { answers });
    const { body } = await allocation(userA);
    expect(body.excludedClasses).toContain("crypto");
    expect(body.template.weights.some((w) => w.assetClass === "crypto")).toBe(false);
    expect(Math.abs(sum(body.template.weights) - 100)).toBeLessThan(0.01);
  });

  it("deny-list: không tên mã/quỹ/sản phẩm, không từ mua/bán/khuyến nghị", async () => {
    griValue = 80;
    for (const idx of [0, 2, 4]) {
      await put(userA, { answers: answersAt(idx) });
      const { raw } = await allocation(userA);
      const all = raw.toLowerCase();
      for (const w of DENY_NAMES) expect(all, `chứa "${w}"`).not.toContain(w);
      const hit = DENY_ACTION.exec(all);
      expect(hit, `chứa từ cấm "${hit?.[0]}"`).toBeNull();
    }
    griValue = 20;
  });
});
