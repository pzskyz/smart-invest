import { expect, test } from "@playwright/test";

/**
 * Mobile 375 px (si-ui-5) — chụp MỌI route để soi bằng mắt.
 *
 * Ảnh KHÔNG commit (nặng) — chỉ ghi nhận xét vào docs/ui-design-system.md.
 * Lệnh: npx playwright test e2e/mobile375.spec.ts
 */
const USER = "e2e-user";
const PASS = "e2e-pass-123456";

const ROUTES = [
  "dashboard",
  "assets",
  "import",
  "my-allocation",
  "xray",
  "tax",
  "profile",
  "goal-planner",
  "channels",
  "stock-screen",
  "watchlist",
  "gri",
  "model-lab",
  "privacy",
  "stock/FPT",
  "stock/VCB",
];

test("375px: không tràn ngang ở mọi route", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 720 });
  await page.goto("/");
  await page.getByLabel("Username").fill(USER);
  await page.getByLabel("Password").fill(PASS);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByRole("heading", { name: "Tổng quan tài sản" })).toBeVisible();

  const bad: string[] = [];
  for (const r of ROUTES) {
    await page.goto(`/#/${r}`);
    await page.waitForTimeout(600);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    if (overflow > 0) bad.push(`#/${r} tràn ${overflow}px`);
  }
  expect(bad).toEqual([]);
});
