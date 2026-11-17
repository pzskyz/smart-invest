// Test B3-N43 L2 — nhãn độ tươi GRI: countTradingDays + computeGriStaleness +
// readGriSnapshot với fixture tmpdir (KHÔNG DB — Postgres chết, route mỏng).
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  computeGriStaleness,
  countTradingDays,
  readGriSnapshot,
  resetGriCache,
  registerGriRoutes,
  GRI_STALE_SESSIONS,
} from "./gri.js";
import Fastify from "fastify";

let tmp: string;
let app: Awaited<ReturnType<typeof Fastify>>;

beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), "gri-stale-"));
});

afterAll(() => {
  rmSync(tmp, { recursive: true, force: true });
});

describe("countTradingDays (B3-N43 L2)", () => {
  it("đếm thứ 2–6 bỏ cuối tuần; from ≥ to → 0", () => {
    // 2026-11-16 (thứ Hai) → 2026-11-20 (thứ Sáu): 4 phiên sau 16/11
    expect(countTradingDays("2026-11-16", "2026-11-20")).toBe(4);
    // qua cuối tuần: 2026-11-20 (Sáu) → 2026-11-23 (Hai) = 1 phiên
    expect(countTradingDays("2026-11-20", "2026-11-23")).toBe(1);
    // chính nó → 0
    expect(countTradingDays("2026-11-16", "2026-11-16")).toBe(0);
    // lùi → 0
    expect(countTradingDays("2026-11-20", "2026-11-16")).toBe(0);
  });
});

describe("computeGriStaleness (B3-N43 L2)", () => {
  const TODAY = "2026-11-18"; // thứ Tư

  it("phiên GRI cũ >3 phiên → stale, stalePillars chứa 'gri'", () => {
    // chấm 2026-11-10 (thứ Ba) → tới 18/11 = 6 phiên > 3
    const r = computeGriStaleness({ date: "2026-11-10" }, TODAY);
    expect(r.stale).toBe(true);
    expect(r.staleDays).toBe(6);
    expect(r.stalePillars).toContain("gri");
  });

  it("phiên mới nhưng 1 trụ đầu vào cũ hơn phiên chấm >3 phiên → stale đúng trụ", () => {
    // chấm hôm nay 2026-11-18; macro đứng 2026-10-30 → gap lớn
    const r = computeGriStaleness(
      {
        date: TODAY,
        inputs_market: TODAY, // market tươi
        inputs_macro: "2026-10-30", // macro cũ ~13 phiên
      },
      TODAY,
    );
    expect(r.stale).toBe(true);
    expect(r.stalePillars).toContain("macro");
    expect(r.stalePillars).not.toContain("market");
    expect(r.staleDays).toBeGreaterThanOrEqual(13);
  });

  it("tất cả tươi (chấm hôm nay + inputs hôm nay) → stale false", () => {
    const r = computeGriStaleness(
      { date: TODAY, inputs_market: TODAY, inputs_macro: TODAY, inputs_sentiment: TODAY },
      TODAY,
    );
    expect(r.stale).toBe(false);
    expect(r.staleDays).toBe(0);
    expect(r.stalePillars).toEqual([]);
  });

  it("inputs thiếu (file cũ không có metadata) → không bịa stale cho trụ đó", () => {
    const r = computeGriStaleness({ date: TODAY }, TODAY);
    expect(r.stale).toBe(false);
  });

  it(`ngưỡng đúng ${GRI_STALE_SESSIONS} phiên (biên: đúng 3 → không stale, 4 → stale)`, () => {
    // 2026-11-13 (thứ Sáu) → 2026-11-18 (thứ Tư): Mon 16, Tue 17, Wed 18 = 3 phiên
    expect(countTradingDays("2026-11-13", "2026-11-18")).toBe(3);
    expect(computeGriStaleness({ date: "2026-11-13" }, TODAY).stale).toBe(false);
    // 2026-11-12 (thứ Năm) → 4 phiên
    expect(computeGriStaleness({ date: "2026-11-12" }, TODAY).stale).toBe(true);
  });
});

describe("readGriSnapshot stale fields + route (B3-N43 L2, không DB)", () => {
  beforeAll(() => {
    // fixture: chấm 2026-11-10 (cũ), macro đầu vào 2026-10-30
    writeFileSync(
      join(tmp, "gri_daily.csv"),
      [
        "date,gri,market_component,macro_component,sentiment_component,inputs_market,inputs_macro,inputs_sentiment",
        "2026-10-28,49.8,19.07,18.24,,2026-10-27,2026-10-27,",
        "2026-11-10,60.4,32.36,15.63,0.4616,2026-11-09,2026-10-30,2026-11-08",
      ].join("\n") + "\n",
      "utf-8",
    );
    resetGriCache();
    app = Fastify({ logger: false });
    registerGriRoutes(app, tmp);
  });

  it("AC3: snapshot trả stale/staleDays/stalePillars đúng fixture", async () => {
    const snap = await readGriSnapshot(tmp, "2026-11-18");
    expect(snap.gri).toBeCloseTo(60.4, 5);
    expect(snap.date).toBe("2026-11-10");
    expect(snap.stale).toBe(true);
    expect(snap.stalePillars).toContain("gri");
    expect(snap.stalePillars).toContain("macro");
    expect(snap.staleDays).toBeGreaterThan(3);
  });

  it("AC3: GET /api/gri/current (AUTH_DISABLED) trả thêm stale/staleDays — không DB", async () => {
    process.env.AUTH_DISABLED = "1";
    resetGriCache();
    try {
      const res = await app.inject({ method: "GET", url: "/api/gri/current" });
      expect(res.statusCode).toBe(200);
      const body = res.json() as {
        gri: number;
        stale: boolean;
        staleDays: number;
        stalePillars: string[];
        date: string;
      };
      expect(body.gri).toBeCloseTo(60.4, 5);
      expect(body.stale).toBe(true);
      expect(typeof body.staleDays).toBe("number");
      expect(Array.isArray(body.stalePillars)).toBe(true);
    } finally {
      delete process.env.AUTH_DISABLED;
      resetGriCache();
    }
  });

  it("file gri_daily.csv cũ không cột inputs → snapshot vẫn trả (không crash), stale theo phiên chấm", async () => {
    writeFileSync(
      join(tmp, "legacy.csv"),
      "date,gri,market_component,macro_component\n2026-11-10,60.4,32.36,15.63\n",
      "utf-8",
    );
    // ghi đè fixture bằng dạng legacy rồi đọc lại
    writeFileSync(join(tmp, "gri_daily.csv"), "date,gri,market_component,macro_component\n2026-11-10,60.4,32.36,15.63\n", "utf-8");
    resetGriCache();
    const snap = await readGriSnapshot(tmp, "2026-11-18");
    expect(snap.gri).toBeCloseTo(60.4, 5);
    expect(snap.stale).toBe(true); // phiên cũ 6 phiên
    expect(snap.stalePillars).toEqual(["gri"]); // inputs thiếu → không bịa trụ
    resetGriCache();
  });
});
