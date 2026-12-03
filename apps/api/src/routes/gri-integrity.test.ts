// Toàn vẹn dữ liệu GRI (sự cố 03/12): readGriRows parse THEO HEADER, runGriDaily ghi lại KHÔNG
// làm rơi cột/ô của dòng cũ, ghi file nguyên tử. Mọi file ghi nằm trong thư mục TẠM.
import { mkdtempSync, rmSync, readdirSync } from "node:fs";
import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { findResearchDataDir } from "@smart-invest/backtest";
import { fileURLToPath } from "node:url";
import { readGriRows, readGriSnapshot, runGriDaily, writeFileAtomic } from "./gri.js";

let tmp = "";
let realData = ""; // CHỈ ĐỌC (nguồn giá cho runGriDaily)
beforeAll(async () => {
  tmp = mkdtempSync(join(tmpdir(), "si-gri-integrity-"));
  realData = await findResearchDataDir(fileURLToPath(import.meta.url));
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const H8 = "date,gri,market_component,macro_component,sentiment_component,inputs_market,inputs_macro,inputs_sentiment";

describe("readGriRows — parse theo header", () => {
  it("file 8 cột: sentiment_component là số, rỗng → undefined; inputs_* nhận YYYY-MM-DD lẫn YYYY", async () => {
    const f = join(tmp, "h8.csv");
    await fs.writeFile(
      f,
      [
        H8,
        "2026-10-28,49.8,19.07,18.24,,,,",
        "2026-11-06,60.49,32.36,15.63,,2026-10-28,,2026-11-19",
        "2026-12-01,36.7,15.58,8.64,0.5232,2026-11-06,2024,2026-12-02",
      ].join("\n") + "\n",
    );
    const rows = await readGriRows(f);
    expect(rows).toHaveLength(3);
    expect(rows[0]!.sentiment_component).toBeUndefined();
    expect(rows[0]!.inputs_market).toBeUndefined();
    expect(rows[1]!.inputs_market).toBe("2026-10-28");
    expect(rows[1]!.inputs_macro).toBeUndefined();
    expect(rows[1]!.inputs_sentiment).toBe("2026-11-19");
    expect(rows[2]!.sentiment_component).toBe(0.5232);
    expect(rows[2]!.inputs_macro).toBe("2024"); // CPI năm — trước đây bị làm rơi
    expect(rows[2]!.inputs_sentiment).toBe("2026-12-02");
  });

  it("không phụ thuộc vị trí cột: thứ tự cột đảo + cột lạ vẫn đọc đúng", async () => {
    const f = join(tmp, "shuffled.csv");
    await fs.writeFile(f, "inputs_macro,note,date,macro_component,gri,market_component,sentiment_component\n2023,x,2026-11-06,15.63,60.49,32.36,0.4\n");
    const [r] = await readGriRows(f);
    expect(r).toMatchObject({ date: "2026-11-06", gri: 60.49, market_component: 32.36, macro_component: 15.63, sentiment_component: 0.4, inputs_macro: "2023" });
  });

  it("file 4 cột cũ vẫn đọc được (không sentiment, không inputs)", async () => {
    const f = join(tmp, "h4.csv");
    await fs.writeFile(f, "date,gri,market_component,macro_component\n2026-10-28,49.8,19.07,18.24\n");
    const [r] = await readGriRows(f);
    expect(r).toEqual({ date: "2026-10-28", gri: 49.8, market_component: 19.07, macro_component: 18.24 });
  });
});

describe("readGriSnapshot thấy inputs_macro 'YYYY' (logic stale CPI L2b chạy trên dữ liệu 8 cột)", () => {
  it("inputs_macro=2022 → trụ macro bị đánh dấu stale", async () => {
    const dir = mkdtempSync(join(tmpdir(), "si-gri-snap-"));
    try {
      await fs.writeFile(
        join(dir, "gri_daily.csv"),
        H8 + "\n2026-12-01,36.7,15.58,8.64,0.5232,2026-12-01,2022,2026-12-01\n",
      );
      const snap = await readGriSnapshot(dir, "2026-12-02");
      expect(snap.stalePillars).toContain("macro");
      expect(snap.stale).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("runGriDaily ghi lại KHÔNG làm rơi dữ liệu dòng cũ", () => {
  // Dòng cũ cố ý có token 'xấu': số thừa số 0, năm CPI, ô rỗng — phải giữ NGUYÊN BYTE.
  const OLD = [
    "2024-01-02,40.100,10.50,12.250,0.50,2023-12-29,2022,2023-12-30",
    "2026-10-28,49.815724571153005,19.07,18.24,,,,",
    "2026-11-06,60.48686439839874,32.36,15.63,,2026-10-28,,2026-11-19",
    "2026-12-01,36.72506332543101,15.58,8.64,0.5232,2026-11-06,2024,2026-12-02",
  ];

  it("file 8 cột → ghi lại: mọi dòng cũ (khác date) giữ nguyên byte, dòng mới được thêm", async () => {
    const f = join(tmp, "rt8.csv");
    await fs.writeFile(f, [H8, ...OLD].join("\n") + "\n");
    const row = await runGriDaily(realData, f);
    expect(row).not.toBeNull();
    const after = (await fs.readFile(f, "utf-8")).trimEnd().split("\n");
    expect(after[0]).toBe(H8);
    const oldDates = new Set(OLD.map((l) => l.split(",")[0]));
    for (const line of OLD) {
      if (line.split(",")[0] === row!.date) continue; // dòng cùng date được THAY
      expect(after, `mất/đổi dòng: ${line}`).toContain(line);
    }
    // dòng mới có đủ 8 ô
    const fresh = after.find((l) => l.startsWith(row!.date + ","))!;
    expect(fresh.split(",")).toHaveLength(8);
    expect(oldDates.has(row!.date) ? after.length : after.length).toBeGreaterThanOrEqual(OLD.length);
  });

  it("chạy 2 lần liên tiếp: idempotent (không nhân đôi, không đổi dòng cũ)", async () => {
    const f = join(tmp, "idem.csv");
    await fs.writeFile(f, [H8, ...OLD].join("\n") + "\n");
    await runGriDaily(realData, f);
    const first = await fs.readFile(f, "utf-8");
    await runGriDaily(realData, f);
    expect(await fs.readFile(f, "utf-8")).toBe(first);
  });

  it("file 4 cột cũ: dòng cũ giữ 4 ô gốc, cột mới thêm vào cuối; cột lạ được bảo toàn", async () => {
    const f = join(tmp, "rt4.csv");
    await fs.writeFile(f, "date,gri,market_component,macro_component,note\n2024-01-02,40.1,10.5,12.25,ghi chú giữ lại\n");
    await runGriDaily(realData, f);
    const lines = (await fs.readFile(f, "utf-8")).trimEnd().split("\n");
    const header = lines[0]!.split(",");
    expect(header.slice(0, 5)).toEqual(["date", "gri", "market_component", "macro_component", "note"]);
    expect(header).toContain("sentiment_component");
    const old = lines[1]!.split(",");
    expect(old.slice(0, 5)).toEqual(["2024-01-02", "40.1", "10.5", "12.25", "ghi chú giữ lại"]);
    expect(old).toHaveLength(header.length);
  });
});

describe("writeFileAtomic", () => {
  it("không để lại file tạm; nội dung đúng", async () => {
    const dir = mkdtempSync(join(tmpdir(), "si-atomic-"));
    try {
      const f = join(dir, "a.csv");
      await writeFileAtomic(f, "x\n");
      await writeFileAtomic(f, "y\n");
      expect(await fs.readFile(f, "utf-8")).toBe("y\n");
      expect(readdirSync(dir)).toEqual(["a.csv"]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("lỗi rename → ném lỗi, dọn file tạm, file đích không đổi", async () => {
    const dir = mkdtempSync(join(tmpdir(), "si-atomic-fail-"));
    try {
      const target = join(dir, "isdir");
      await fs.mkdir(target); // rename file → thư mục đích tồn tại = lỗi
      await expect(writeFileAtomic(target, "z")).rejects.toThrow();
      expect(readdirSync(dir)).toEqual(["isdir"]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("đọc trong lúc ghi liên tục: không bao giờ thấy file dở", async () => {
    const dir = mkdtempSync(join(tmpdir(), "si-atomic-race-"));
    try {
      const f = join(dir, "r.csv");
      const A = "a".repeat(200_000) + "\n";
      const B = "b".repeat(200_000) + "\n";
      await writeFileAtomic(f, A);
      let stop = false;
      const writer = (async () => {
        for (let i = 0; i < 60 && !stop; i++) await writeFileAtomic(f, i % 2 ? A : B);
      })();
      let bad = 0;
      for (let i = 0; i < 200; i++) {
        const got = await fs.readFile(f, "utf-8");
        if (got !== A && got !== B) bad++;
      }
      stop = true;
      await writer;
      expect(bad).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
