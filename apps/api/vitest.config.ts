import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    exclude: ["**/node_modules/**", "**/dist/**"],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // Test DB dùng chung DB test `si_test` (tạo→migrate→test→DROP). Chạy tuần tự
    // để hai file test không tranh chấp tạo/xóa DB cùng lúc.
    fileParallelism: false,
  },
});
