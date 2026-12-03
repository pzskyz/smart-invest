// e2e/prepare.mjs — dựng môi trường e2e CÁCH LY: DB riêng si_e2e (xoá + tạo lại mỗi lần),
// migrate, seed 1 user test, build package dùng chung. KHÔNG đụng si_dev hay research/data.
import { execFileSync } from "node:child_process";
import pg from "pg";

const HOST = process.env.E2E_PG_HOST ?? "127.0.0.1:5533";
const CRED = "si:si_local_dev"; // mật khẩu dev cục bộ (đã có trong mã nguồn), không phải secret
export const E2E_DB = "si_e2e";
const ADMIN_URL = `postgresql://${CRED}@${HOST}/postgres`;
const E2E_URL = `postgresql://${CRED}@${HOST}/${E2E_DB}`;

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: "inherit", ...opts });

run("npm", ["run", "build", "-w", "@smart-invest/shared", "-w", "@smart-invest/backtest"]);

const admin = new pg.Client({ connectionString: ADMIN_URL });
await admin.connect();
await admin.query(`DROP DATABASE IF EXISTS ${E2E_DB} WITH (FORCE)`);
await admin.query(`CREATE DATABASE ${E2E_DB}`);
await admin.end();

run("npx", ["drizzle-kit", "migrate"], { cwd: "apps/api", env: { ...process.env, DATABASE_URL: E2E_URL } });
run("npx", ["tsx", "scripts/seed-admin.ts"], {
  env: { ...process.env, DATABASE_URL: E2E_URL, ADMIN_USERNAME: "e2e-user", ADMIN_PASSWORD: "e2e-pass-123456" },
});
console.log(`e2e: ${E2E_DB} sẵn sàng`);
