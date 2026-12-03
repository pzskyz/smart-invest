import { randomBytes } from "node:crypto";

// Tên DB test duy nhất mỗi lượt/mỗi file: si_test_<pid>_<hex6>.
// Hai lượt test chạy song song (2 phiên, hoặc test + test:db) không còn DROP DB của nhau.
// Chỉ [a-z0-9_], luôn ≤ 63 ký tự (giới hạn định danh Postgres) nên dùng thẳng không cần quote.
export function uniqueTestDbName(prefix = "si_test"): string {
  return `${prefix}_${process.pid}_${randomBytes(3).toString("hex")}`.slice(0, 63);
}
