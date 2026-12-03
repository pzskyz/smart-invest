import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    exclude: ["**/node_modules/**", "**/dist/**"],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // Mỗi file test tạo DB riêng `si_test_<pid>_<hex6>` (src/test-db.ts) → migrate → test →
    // DROP, nên hai lượt chạy song song không đè nhau. Vẫn chạy tuần tự giữa các file để
    // giảm tải kết nối/CPU lên một container Postgres.
    fileParallelism: false,
  },
});
