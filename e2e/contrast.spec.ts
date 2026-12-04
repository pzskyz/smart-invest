import { expect, test, type Page } from "@playwright/test";
const USER = "e2e-user";
const PASS = "e2e-pass-123456";

async function sample(page: Page) {
  return page.evaluate(() => {
    const lum = (rgb: number[]) => {
      const c = rgb.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
    };
    const parse = (s: string) => (s.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    const bgOf = (el: Element): number[] => {
      let e: Element | null = el;
      while (e) {
        const bg = getComputedStyle(e).backgroundColor;
        const p = parse(bg);
        const m = bg.match(/rgba?\([^)]*\)/);
        const alpha = m && m[0]!.includes("rgba") ? Number(m[0]!.split(",")[3]!.trim()) : 1;
        if (p.length === 3 && alpha > 0.5) return p;
        e = e.parentElement;
      }
      return [2, 6, 23];
    };
    const out: Array<{ text: string; color: string; ratio: number; size: string }> = [];
    const seen = new Set<string>();
    for (const el of Array.from(document.querySelectorAll("p, span, li, td, th, h1, h2, h3, a, button, label, dt, dd"))) {
      const t = (el.textContent ?? "").trim();
      if (!t || t.length > 120 || seen.has(t)) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none") continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const fg = parse(cs.color);
      const bg = bgOf(el);
      const l1 = lum(fg), l2 = lum(bg);
      const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      seen.add(t);
      out.push({ text: t.slice(0, 40), color: cs.color, ratio: Math.round(ratio * 100) / 100, size: cs.fontSize });
    }
    return out;
  });
}

const ROUTES = ["dashboard", "assets", "channels", "my-allocation", "gri", "tax", "xray", "watchlist", "import", "privacy", "profile", "goal-planner", "model-lab", "stock-screen"];

/**
 * ĐO TƯƠNG PHẢN THẬT (si-ui-5) — chạy trên trình duyệt thật, đo màu
 * chữ VÀ màu nền thực tế (nền pha lớp cha) của từng phần tử hiển thị.
 *
 * Ngưỡng WCAG 2.1 AA: chữ thường ≥ 4.5:1 (chữ ≥ 18.66px đậm thì ≥ 3:1).
 * Đây là bảo đảm KHÔNG TỤT khi ai đó đổi token sai.
 */
test("do tuong phan that tren moi trang", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await page.getByLabel("Username").fill(USER);
  await page.getByLabel("Password").fill(PASS);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByRole("heading", { name: "Tổng quan tài sản" })).toBeVisible();

  const all: Array<{ route: string; text: string; ratio: number; size: string }> = [];
  for (const r of ROUTES) {
    await page.goto(`/#/${r}`);
    await page.waitForTimeout(700);
    for (const s of await sample(page)) {
      all.push({ route: r, ...s });
    }
  }
  const bad = all.filter((s) => s.ratio < 4.5);
  console.log(`Tổng mẫu: ${all.length}, dưới 4.5: ${bad.length}`);
  for (const s of bad.slice(0, 25)) console.log(`  [${s.route}] ${s.ratio} ${s.size} "${s.text}" ${s.color}`);
  expect(bad).toEqual([]);
});
