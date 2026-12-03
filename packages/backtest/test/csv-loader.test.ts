// Loader CSV: ticker trùng giữa 2 file KHÔNG được ghi đè thầm (lỗi thật: crypto_btc.csv — 1 năm —
// đè btc_usd.csv — 6 năm vì sort tên file, cùng ticker BTC).
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  COLLISION_RULE_LONGEST,
  buildGriFactors,
  findResearchDataDir,
  loadCsvDir,
  loadCsvDirWithReport,
  officialGriWeights,
  scoreDaily,
} from "../src/index.js";

let tmp = "";
beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), "si-csv-"));
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
afterEach(() => vi.restoreAllMocks());

const HDR = "date,ticker,close,open,high,low,volume\n";
function csv(name: string, ticker: string, dates: string[]): void {
  const rows = dates.map((d, i) => `${d},${ticker},${100 + i},${100 + i},${100 + i},${100 + i},0`).join("\n");
  writeFileSync(join(tmp, name), HDR + rows + "\n");
}
const days = (from: number, n: number): string[] =>
  Array.from({ length: n }, (_, i) => new Date(Date.UTC(2024, 0, 1 + from + i)).toISOString().slice(0, 10));

describe("loadCsvDir — ticker trùng giữa 2 file", () => {
  it("quét thư mục: giữ chuỗi DÀI nhất bất kể thứ tự tên file (file ngắn đứng SAU theo chữ cái không còn đè)", async () => {
    csv("btc_usd.csv", "BTC", days(0, 100)); // dài
    csv("crypto_btc.csv", "BTC", days(80, 20)); // ngắn, tên sau
    csv("aaa_short.csv", "ETH", days(0, 5)); // ngắn, tên TRƯỚC
    csv("zzz_long.csv", "ETH", days(0, 50)); // dài, tên sau
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const rep = await loadCsvDirWithReport(tmp);
    expect(rep.series.get("BTC")!.rows).toHaveLength(100);
    expect(rep.series.get("ETH")!.rows).toHaveLength(50);
    const btc = rep.collisions.find((c) => c.ticker === "BTC")!;
    expect(btc).toMatchObject({ kept: "btc_usd.csv", dropped: ["crypto_btc.csv"], rule: COLLISION_RULE_LONGEST });
    expect(btc.files.sort()).toEqual(["btc_usd.csv", "crypto_btc.csv"]);
    expect(rep.collisions.find((c) => c.ticker === "ETH")!.kept).toBe("zzz_long.csv");
  });

  it("hòa số dòng → ngày cuối muộn hơn thắng; hòa nữa → tên file theo chữ cái", async () => {
    for (const f of ["btc_usd.csv", "crypto_btc.csv", "aaa_short.csv", "zzz_long.csv"]) rmSync(join(tmp, f), { force: true });
    csv("a.csv", "TIE", days(0, 10));
    csv("b.csv", "TIE", days(5, 10)); // cùng 10 dòng, ngày cuối muộn hơn
    csv("c.csv", "SAME", days(0, 10));
    csv("d.csv", "SAME", days(0, 10)); // giống hệt → chọn c.csv (chữ cái)
    const rep = await loadCsvDirWithReport(tmp);
    expect(rep.collisions.find((c) => c.ticker === "TIE")!.kept).toBe("b.csv");
    expect(rep.collisions.find((c) => c.ticker === "SAME")!.kept).toBe("c.csv");
  });

  it("loadCsvDir mặc định (quét) CẢNH BÁO qua console.warn khi có trùng — không im lặng", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await loadCsvDir(tmp);
    const msgs = warn.mock.calls.map((c) => String(c[0]));
    expect(msgs.some((m) => m.includes("TIE") && m.includes("a.csv") && m.includes("b.csv"))).toBe(true);
  });

  it("danh sách file TƯỜNG MINH mà ticker trùng → ném lỗi nêu rõ ticker + file", async () => {
    await expect(loadCsvDir(tmp, ["a.csv", "b.csv"])).rejects.toThrow(/TIE.*a\.csv, b\.csv/);
  });

  it("onCollision: 'longest' cho phép danh sách tường minh; 'error' ép lỗi khi quét", async () => {
    const m = await loadCsvDir(tmp, ["a.csv", "b.csv"], { onCollision: "longest" });
    expect(m.get("TIE")!.rows).toHaveLength(10);
    await expect(loadCsvDir(tmp, undefined, { onCollision: "error" })).rejects.toThrow(/Ticker trùng/);
  });

  it("không trùng → không cảnh báo, không collisions; file không phải chuỗi giá vẫn bị bỏ qua", async () => {
    const dir = mkdtempSync(join(tmpdir(), "si-csv-ok-"));
    try {
      writeFileSync(join(dir, "x.csv"), HDR + "2024-01-01,XX,1,1,1,1,0\n");
      writeFileSync(join(dir, "events.csv"), "date,event,category\n2024-01-01,a,b\n");
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const rep = await loadCsvDirWithReport(dir);
      expect(rep.collisions).toEqual([]);
      expect([...rep.series.keys()]).toEqual(["XX"]);
      await loadCsvDir(dir);
      expect(warn).not.toHaveBeenCalled();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("dữ liệu research/data THẬT (chỉ đọc)", () => {
  let dataDir = "";
  beforeAll(async () => {
    dataDir = await findResearchDataDir(fileURLToPath(import.meta.url));
  });

  it("BTC lấy chuỗi dài btc_usd.csv (từ 2020), KHÔNG phải chuỗi 1 năm crypto_btc.csv", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const rep = await loadCsvDirWithReport(dataDir);
    const btc = rep.series.get("BTC")!;
    expect(btc.rows.length).toBeGreaterThan(2000);
    expect(btc.rows[0].date <= "2020-01-31").toBe(true);
    const c = rep.collisions.find((x) => x.ticker === "BTC");
    expect(c?.kept).toBe("btc_usd.csv");
    expect(c?.dropped).toContain("crypto_btc.csv");
  });

  it("GRI KHÔNG phụ thuộc BTC: điểm GRI từng ngày giống hệt dù BTC là chuỗi dài hay chuỗi cũ 1 năm", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const fixed = await loadCsvDir(dataDir); // quy tắc mới
    // mô phỏng lỗi cũ: crypto_btc.csv (1 năm) đè btc_usd.csv
    const old = new Map(fixed);
    const files = await loadCsvDir(dataDir, ["crypto_btc.csv"]);
    old.set("BTC", files.get("BTC")!);
    expect(old.get("BTC")!.rows.length).toBeLessThan(fixed.get("BTC")!.rows.length);
    const w = officialGriWeights();
    const a = scoreDaily(buildGriFactors(fixed, "VNINDEX"), w);
    const b = scoreDaily(buildGriFactors(old, "VNINDEX"), w);
    expect(a.length).toBeGreaterThan(1000);
    expect(b).toEqual(a);
  });
});
