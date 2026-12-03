import { describe, expect, it } from "vitest";
import { DEFAULT_ROUTE, ROUTES, hrefOf, routeFromHash } from "./routes";

describe("routes — bảng route duy nhất", () => {
  it("id không trùng, nhãn không rỗng", () => {
    const ids = ROUTES.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of ROUTES) expect(r.label.trim().length).toBeGreaterThan(0);
  });

  it("parse #/id, #id (cũ), có query; hash lạ/rỗng → trang mặc định", () => {
    expect(routeFromHash("#/gri").id).toBe("gri");
    expect(routeFromHash("#gri").id).toBe("gri");
    expect(routeFromHash("#/my-allocation?x=1").id).toBe("my-allocation");
    expect(routeFromHash("#/khong-co").id).toBe(DEFAULT_ROUTE);
    expect(routeFromHash("").id).toBe(DEFAULT_ROUTE);
    for (const r of ROUTES) expect(routeFromHash(hrefOf(r.id)).id).toBe(r.id);
  });

  it("mọi link nội bộ href=\"#…\" trong mã nguồn trỏ tới route có thật, dạng #/id", () => {
    // Vite đọc nguyên văn mọi file nguồn (không cần API Node trong web tsconfig)
    const files = import.meta.glob(["./**/*.tsx", "./**/*.ts", "!./**/*.test.*"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    expect(Object.keys(files).length).toBeGreaterThan(10);
    const ids = new Set(ROUTES.map((r) => r.id));
    const bad: string[] = [];
    for (const [f, src] of Object.entries(files)) {
      for (const m of src.matchAll(/href="#([^"]*)"/g)) {
        const raw = m[1];
        const id = raw.replace(/^\//, "").split(/[?/]/)[0];
        if (!raw.startsWith("/") || !ids.has(id)) bad.push(`${f}: #${raw}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
