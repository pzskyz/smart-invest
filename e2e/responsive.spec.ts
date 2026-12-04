import { expect, test, type Page } from "@playwright/test";

// Kiểm tra responsive ở 375 px (si-ui-1): không tràn ngang toàn trang.
// Bảng cuộn ngang TRONG khung riêng — không kéo dài cả trang.
const USER = "e2e-user";
const PASS = "e2e-pass-123456";

/** Chiều rộng scroll ngang của trang (0 = không tràn). */
async function overflowX(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

test("375px: không tràn ngang toàn trang, menu trượt mở/đóng được", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 720 });

  await page.goto("/");
  await page.getByLabel("Username").fill(USER);
  await page.getByLabel("Password").fill(PASS);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByRole("heading", { name: "Tổng quan tài sản" })).toBeVisible();

  // Không tràn ngang ở trang Tổng quan.
  expect(await overflowX(page)).toBeLessThanOrEqual(0);

  // Menu trượt: mặc định ẩn (translate), nút ☰ mở ra.
  const sidenav = page.locator("#app-sidenav");
  await expect(sidenav).not.toBeInViewport();
  await page.getByRole("button", { name: "Mở menu" }).click();
  await expect(sidenav).toBeInViewport();

  // Bấm một mục trong menu → điều hướng + menu đóng lại.
  await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Thuế", exact: true }).click();
  await expect(page).toHaveURL(/#\/tax/);
  await expect(sidenav).not.toBeInViewport();
  expect(await overflowX(page)).toBeLessThanOrEqual(0);

  // Chuông luôn hiện ở mọi trang (nằm ở thanh trên).
  await expect(page.getByTestId("notif-toggle")).toBeVisible();
});
