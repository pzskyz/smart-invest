// Playwright e2e — luồng chính trên app thật (API + web dựng riêng ở cổng 3101/5174, DB si_e2e).
// Chạy: npm run e2e   (tự chạy e2e/prepare.mjs trước). Local dùng Chrome cài sẵn; CI dùng chromium.
import { defineConfig } from "@playwright/test";

const API_PORT = 3101;
const WEB_PORT = 5174;
const DB = "postgresql://si:si_local_dev@127.0.0.1:5533/si_e2e";

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://127.0.0.1:${WEB_PORT}`,
    channel: process.env.CI ? undefined : "chrome",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: "npx tsx apps/api/src/server.ts",
      url: `http://127.0.0.1:${API_PORT}/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        PORT: String(API_PORT),
        HOST: "127.0.0.1",
        DATABASE_URL: DB,
        APP_TOKEN_SECRET: "e2e-only-secret-not-for-prod-1234567890",
        APP_ORIGIN: `http://127.0.0.1:${WEB_PORT}`,
        FIREANT_TOKEN: "",
        // Bộ kiểm thử duyệt nhiều route liên tiếp (contrast + 375px) nên vượt
        // quota 100 req/phút mặc định của API → 429 giữa chừng.
        RATE_LIMIT_MAX: "10000",
      },
    },
    {
      command: `npm run dev -w apps/web -- --port ${WEB_PORT} --strictPort --host 127.0.0.1`,
      url: `http://127.0.0.1:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { VITE_API_BASE_URL: `http://127.0.0.1:${API_PORT}` },
    },
  ],
});
