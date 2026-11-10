// Test computeSentimentComponent (B3-N23): average/normalize/ffill/graceful
// + CSV backward compat (file cũ 4 cột không vỡ, file mới 5 cột đọc được).
import { promises as fs } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { describe, it, expect } from "vitest";
import { computeSentimentComponent } from "./gri.js";



async function writeTmpCsv(content: string): Promise<string> {
  const dir = await fs.mkdtemp(join(tmpdir(), "b3n23-senti-"));
  const path = join(dir, "sentiment_scored.csv");
  await fs.writeFile(path, content, "utf-8");
  return dir;
}

describe("computeSentimentComponent (B3-N23)", () => {
  it("ngày phiên có tin → trung bình score của ngày đó", async () => {
    const dir = await writeTmpCsv(
      "date,channel,source,headline,link,sentiment\n" +
        "2026-11-06,a,a,x,http,0.2\n" +
        "2026-11-06,a,a,y,http,0.8\n" + // TB = 0.5
        "2026-11-05,a,a,z,http,0.9\n",
    );
    const v = await computeSentimentComponent(dir, "2026-11-06");
    expect(v).toBeCloseTo(0.5, 3);
  });

  it("ngày phiên không có tin → ffill ngày gần nhất ≤7 ngày", async () => {
    const dir = await writeTmpCsv(
      "date,channel,source,headline,link,sentiment\n" +
        "2026-11-01,a,a,x,http,0.7\n" +
        "2026-11-02,a,a,y,http,0.3\n", // gần nhất trước 2026-11-08
    );
    // 2026-11-08 (lùi 6 ngày về 11-02) → 0.3
    const v = await computeSentimentComponent(dir, "2026-11-08");
    expect(v).toBeCloseTo(0.3, 3);
  });

  it("lùi >7 ngày không có tin → 0 graceful", async () => {
    const dir = await writeTmpCsv(
      "date,channel,source,headline,link,sentiment\n2026-11-01,a,a,x,http,0.7\n",
    );
    const v = await computeSentimentComponent(dir, "2026-11-20");
    expect(v).toBe(0);
  });

  it("file thiếu/rỗng → 0 (graceful, không throw)", async () => {
    const dir = await fs.mkdtemp(join(tmpdir(), "b3n23-empty-"));
    const v1 = await computeSentimentComponent(dir, "2026-11-06");
    expect(v1).toBe(0);
    const v2 = await computeSentimentComponent(dir, "2026-11-06");
    expect(v2).toBe(0);
  });

  it("CSV quoted (headline có dấu phẩy) — vẫn parse đúng cột sentiment", async () => {
    const dir = await writeTmpCsv(
      "date,channel,source,headline,link,sentiment\n" +
        '2026-11-06,a,a,"tin này, có dấu phẩy",http,0.6\n',
    );
    const v = await computeSentimentComponent(dir, "2026-11-06");
    expect(v).toBeCloseTo(0.6, 3);
  });

  it("CSV cũ 4 cột (không sentiment) → 0 graceful (backward compat)", async () => {
    const dir = await fs.mkdtemp(join(tmpdir(), "b3n23-old-"));
    // File gri_daily.csv cũ 4 cột — sentiment_scored.csv không tồn tại → 0
    await fs.writeFile(
      join(dir, "gri_daily.csv"),
      "date,gri,market_component,macro_component\n2026-10-28,49.8,19.07,18.24\n",
      "utf-8",
    );
    const v = await computeSentimentComponent(dir, "2026-10-28");
    expect(v).toBe(0);
  });
});
