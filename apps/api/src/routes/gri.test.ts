import { afterAll, describe, expect, it } from "vitest";
import { promises as fs } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildApp } from "../index.js";
import { readGriSnapshot, runGriDaily } from "./gri.js";

// B3-N12 — test GRI hằng ngày: route CONTRACT + idempotent + snapshot null.
// Route đọc research/data/gri_daily.csv (file thật được commit cùng WP).

const app = buildApp();

afterAll(async () => {
  await app.close();
});

describe("GET /api/gri/current — CONTRACT (B3-N12)", () => {
  it("trả snapshot mới nhất theo CONTRACT {gri, ts, source, threshold:26}", async () => {
    const res = await app.inject({ method: "GET", url: "/api/gri/current" });

    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      gri: number | null;
      ts: string | null;
      source?: string;
      threshold?: number;
      date?: string;
    };

    // gri_daily.csv đã được commit với ≥1 dòng → gri phải có giá trị
    expect(body.gri).not.toBeNull();
    expect(body.gri!).toBeGreaterThanOrEqual(0);
    expect(body.gri!).toBeLessThanOrEqual(100);
    expect(body.ts).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(body.threshold).toBe(26);
    expect(body.source).toContain("3-trụ MVP");
    expect(body.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("CSV rỗng/file thiếu → { gri: null, ts: null } HTTP 200 (không lỗi)", async () => {
    const emptyDir = await fs.mkdtemp(join(tmpdir(), "gri-empty-"));
    try {
      const snapshot = await readGriSnapshot(emptyDir);
      expect(snapshot.gri).toBeNull();
      expect(snapshot.ts).toBeNull();
    } finally {
      await fs.rm(emptyDir, { recursive: true, force: true });
    }
  });

  it("script idempotent — chạy 2 lần cùng ngày → 1 dòng, không nhân đôi", async () => {
    const emptyDir = await fs.mkdtemp(join(tmpdir(), "gri-run-"));
    try {
      // dataset thật research/data (read-only) — ghi output ra tmp
      const first = await runGriDaily(undefined, join(emptyDir, "gri_daily.csv"));
      expect(first).not.toBeNull();
      const second = await runGriDaily(undefined, join(emptyDir, "gri_daily.csv"));
      expect(second).not.toBeNull();
      expect(second!.date).toBe(first!.date);

      const raw = await fs.readFile(join(emptyDir, "gri_daily.csv"), "utf-8");
      const lines = raw.trim().split("\n");
      expect(lines.length).toBe(2); // header + đúng 1 dòng
      expect(lines[1]).toContain(first!.date);
    } finally {
      await fs.rm(emptyDir, { recursive: true, force: true });
    }
  });
});
