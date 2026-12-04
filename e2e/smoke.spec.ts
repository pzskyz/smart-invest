import { expect, test, type Page } from "@playwright/test";

// Luồng chính người dùng: đăng nhập → tạo tài sản → tổng quan → nhập CSV → GRI → dữ liệu của tôi → đăng xuất.
const USER = "e2e-user";
const PASS = "e2e-pass-123456";

// Nav đã nhóm (si-ui-1): mục trang là <a href="#/id"> trong <nav aria-label="Điều hướng chính">.
// Tiêu đề nhóm là <button> (mở/thu gọn) nên phải lấy đúng vai "link" để không bấm nhầm nhóm.
async function nav(page: Page, label: string) {
  await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: label, exact: true }).click();
}

test("luồng chính end-to-end", async ({ page }) => {
  await test.step("đăng nhập", async () => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Đăng nhập" })).toBeVisible();
    await page.getByLabel("Username").fill(USER);
    await page.getByLabel("Password").fill(PASS);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page.getByRole("heading", { name: "Tổng quan tài sản" })).toBeVisible();
  });

  // si-assets-1 (D1/D5): không tạo nhóm thủ công; nhóm định sẵn, thêm tài sản qua hộp thoại.
  await test.step("thêm khoản tài sản có giao dịch qua hộp thoại", async () => {
    await nav(page, "Tài sản");
    await expect(page.getByRole("heading", { name: /Tiền gửi & tiết kiệm/ })).toBeVisible();
    await page.getByRole("button", { name: "Thêm tài sản" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("asset class").selectOption("cash");
    await dialog.getByLabel("tên tài sản").fill("Sổ E2E");
    await dialog.getByLabel("quick quantity").fill("1");
    await dialog.getByLabel("quick price").fill("50000000");
    await dialog.getByRole("button", { name: "Thêm tài sản" }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page.getByText("Sổ E2E")).toBeVisible();
  });

  // si-assets-4 (D2): khối sản phẩm tham khảo dùng dữ liệu thật (research/data) qua API.
  await test.step("khối sản phẩm đầu tư tham khảo hiện số lịch sử + disclaimer", async () => {
    const block = page.getByTestId("investment-products");
    await expect(block.getByRole("heading", { name: "Sản phẩm đầu tư tham khảo" })).toBeVisible();
    await expect(block.getByRole("note")).toContainText("kết quả quá khứ");
    await expect(block.getByText("VN-Index")).toBeVisible();
    await expect(block.getByText(/\+[\d.,]+%\/năm/).first()).toBeVisible();
    await expect(block.getByText("Chưa có số liệu").first()).toBeVisible();
  });

  await test.step("tổng quan hiện tổng 50 triệu", async () => {
    await nav(page, "Tổng quan");
    await expect(page.getByTestId("total-value")).toHaveText(/50[.,]000[.,]000/);
    await expect(page.getByTestId("market-basis")).toContainText("1 khoản theo vốn");
  });

  await test.step("nhập CSV mẫu vào nhóm", async () => {
    await nav(page, "Nhập CSV");
    await page.getByTestId("source-select").selectOption("template");
    await page.getByTestId("btn-fill-sample").click();
    await page.getByTestId("btn-preview").click();
    await expect(page.getByTestId("preview-table")).toBeVisible();
    await page.getByTestId("btn-goto-step3").click();
    // CSV CTCK là chứng khoán → nhóm định sẵn "Chứng khoán" (wizard đã chọn sẵn, chọn lại cho chắc).
    await page.getByTestId("group-select").selectOption({ label: "Chứng khoán (cổ phiếu/quỹ/ETF)" });
    await page.getByTestId("btn-commit").click();
    await expect(page.getByTestId("commit-summary")).toHaveText(/Imported: 3 · Skipped: 0 · Lỗi dòng: 0/);
  });

  await test.step("trang GRI hiển thị", async () => {
    await nav(page, "GRI");
    await expect(page.getByTestId("gri-beta-label")).toBeVisible();
  });

  await test.step("dữ liệu của tôi: nhật ký có thao tác vừa làm + xuất dữ liệu", async () => {
    await nav(page, "Dữ liệu");
    await expect(page.getByTestId("audit-row").first()).toBeVisible();
    const download = page.waitForEvent("download");
    await page.getByTestId("export-btn").click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/\.json$/);
  });

  await test.step("đăng xuất", async () => {
    await page.getByRole("button", { name: "logout" }).click();
    await expect(page.getByRole("heading", { name: "Đăng nhập" })).toBeVisible();
  });
});
