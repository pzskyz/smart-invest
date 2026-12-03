// si-migration-when-drift (03/12) — hàng rào journal drizzle.
//
// drizzle-orm migrator chỉ áp migration có `when` (folderMillis) LỚN HƠN created_at
// lớn nhất đã ghi trong DB. Journal hiện có mốc ở tương lai (0001/0003/0004 ~ 26/12/2026,
// do chỉnh tay trước đây), nên migration mới do drizzle-kit sinh với mốc "bây giờ" sẽ bị
// BỎ QUA IM LẶNG trên DB đang chạy (gặp thật ở J5a). Test này chặn điều đó: mỗi entry
// phải có `when` lớn hơn MỌI entry đứng trước.
//
// Cách sửa khi test này đỏ: đặt `when` của migration mới = (max when hiện có) + 1 trong
// drizzle/meta/_journal.json (sau 2026-12-26 mốc thật sẽ tự lớn hơn — không cần chỉnh tay).
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const drizzleDir = join(dirname(fileURLToPath(import.meta.url)), "../drizzle");

interface JournalEntry {
  idx: number;
  when: number;
  tag: string;
}

const journal = JSON.parse(readFileSync(join(drizzleDir, "meta/_journal.json"), "utf-8")) as {
  entries: JournalEntry[];
};

// Vi phạm CŨ đã biết, đã áp trên mọi DB hiện có (si_dev migrate tuần tự từ trống 03/12,
// CI luôn DB trống) — KHÔNG thêm vào danh sách này cho migration mới.
const LEGACY_OUT_OF_ORDER = new Set(["0002_unit_column"]);

describe("drizzle journal (si-migration-when-drift)", () => {
  it("idx liên tục 0..n-1 và mỗi tag có file SQL", () => {
    journal.entries.forEach((e, i) => {
      expect(e.idx).toBe(i);
      expect(existsSync(join(drizzleDir, `${e.tag}.sql`))).toBe(true);
    });
  });

  it("when tăng nghiêm ngặt so với MỌI entry trước (trừ ngoại lệ cũ đã biết)", () => {
    let maxWhen = -Infinity;
    const violations: string[] = [];
    for (const e of journal.entries) {
      if (e.when <= maxWhen && !LEGACY_OUT_OF_ORDER.has(e.tag)) {
        violations.push(`${e.tag}: when=${e.when} <= max trước đó ${maxWhen} → sửa thành ${maxWhen + 1}`);
      }
      maxWhen = Math.max(maxWhen, e.when);
    }
    expect(violations).toEqual([]);
  });

  it("danh sách ngoại lệ cũ không chứa tag lạ", () => {
    const tags = new Set(journal.entries.map((e) => e.tag));
    for (const t of LEGACY_OUT_OF_ORDER) expect(tags.has(t)).toBe(true);
  });
});
