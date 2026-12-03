// Hàng rào: KHÔNG file test nào được ghi/xoá/đổi tên vào research/data thật (sự cố 03/12:
// stress-test.test.ts ghi đè gri_daily.csv thật bằng fixture → cron chấm trên fixture → tin Telegram sai).
// Quy tắc tĩnh: file *.test.ts có thao tác GHI file thì (1) không được nhắc tới đường dẫn research/data
// làm ĐÍCH ghi, (2) phải dùng thư mục tạm (mkdtemp/tmpdir). Việc ĐỌC research/data vẫn được phép.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const WRITE_OP = /\b(writeFile|writeFileSync|appendFile|appendFileSync|rmSync|unlinkSync|renameSync|copyFileSync|cpSync|truncate)\b|\bfs\.(rm|unlink|rename|copyFile|cp)\(/;

function testFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "dist" || name.startsWith(".")) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) testFiles(p, out);
    else if (/\.test\.tsx?$/.test(name)) out.push(p);
  }
  return out;
}

describe("hàng rào ghi dữ liệu thật", () => {
  const files = ["apps", "packages", "scripts"]
    .map((d) => join(ROOT, d))
    .flatMap((d) => {
      try {
        return testFiles(d);
      } catch {
        return [];
      }
    })
    .filter((f) => !f.endsWith("no-real-data-writes.test.ts"));

  it("quét được các file test (sanity)", () => {
    expect(files.length).toBeGreaterThan(20);
  });

  it("test có thao tác ghi file đều dùng thư mục tạm và không nhắm vào research/data", () => {
    const offenders: string[] = [];
    for (const f of files) {
      const src = readFileSync(f, "utf-8");
      if (!WRITE_OP.test(src)) continue;
      const rel = relative(ROOT, f);
      const usesTmp = /mkdtemp|tmpdir\(\)/.test(src);
      // đường dẫn research/data xuất hiện cùng thao tác ghi → chỉ chấp nhận khi là NGUỒN copy (REAL_DATA/realData)
      const writesRealPath = /(?:writeFile|writeFileSync|rm|rmSync|unlink|rename)\([^)]*research[\\/]data/.test(src);
      if (!usesTmp || writesRealPath) offenders.push(rel);
    }
    expect(offenders, "test ghi vào dữ liệu thật hoặc không dùng thư mục tạm: " + offenders.join(", ")).toEqual([]);
  });
});
