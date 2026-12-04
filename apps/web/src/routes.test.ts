import { describe, expect, it } from "vitest";
import { DEFAULT_ROUTE, ROUTES, hrefOf, routeFromHash } from "./routes";
import { NAV_GROUPS } from "./shell/nav-config";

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
    // Fragment trong trang (vd skip-link "#main-content") phải có id tương ứng
    // trong mã nguồn — không phải route.
    const anchors = new Set<string>();
    for (const src of Object.values(files)) {
      for (const m of src.matchAll(/id="([^"]+)"/g)) anchors.add(m[1]);
    }
    const bad: string[] = [];
    for (const [f, src] of Object.entries(files)) {
      for (const m of src.matchAll(/href="#([^"]*)"/g)) {
        const raw = m[1];
        if (raw.startsWith("/")) {
          // Dạng #/id → phải là route có thật.
          const id = raw.replace(/^\//, "").split(/[?/]/)[0];
          if (!ids.has(id)) bad.push(`${f}: #${raw}`);
        } else if (raw.length > 0 && !anchors.has(raw)) {
          // Dạng #anchor → phải là id có thật trong trang.
          bad.push(`${f}: #${raw}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it("mọi route hiển thị đều thuộc đúng MỘT nhóm nav (route ẩn thì không cần)", () => {
    const visible = ROUTES.filter((r) => !r.hidden).map((r) => r.id);
    const inNav = NAV_GROUPS.flatMap((g) => [...g.routeIds]);
    // Không route nào lặp giữa các nhóm.
    expect(new Set(inNav).size).toBe(inNav.length);
    // Mọi route hiển thị đều vào được từ nav.
    expect([...visible].sort()).toEqual([...inNav].sort());
  });
});
