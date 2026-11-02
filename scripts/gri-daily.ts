/**
 * B3-N12 — GRI hằng ngày: tính GRI phiên mới nhất từ dataset research/data/
 * → ghi dòng vào research/data/gri_daily.csv (idempotent).
 *
 * Cách chạy:
 *   npx tsx scripts/gri-daily.ts
 *
 * Logic nằm ở apps/api/src/routes/gri.ts (runGriDaily) — cùng module với
 * route GET /api/gri/current để script + endpoint luôn dùng cùng công thức.
 * Idempotent: chạy lại cùng ngày → thay dòng cũ, không nhân đôi.
 */

import { runGriDaily, defaultGriDataDir } from "../apps/api/src/routes/gri.js";

async function main() {
  const dataDir = await defaultGriDataDir();
  console.log(`Đang tính GRI phiên mới nhất từ ${dataDir}...`);

  const row = await runGriDaily();
  if (!row) {
    console.error("Không tính được GRI — dataset thiếu factor (cần ≥63 phiên rolling).");
    process.exit(1);
  }

  console.log(
    `GRI phiên ${row.date}: ${row.gri} (market ${row.market_component}, macro ${row.macro_component}) → đã ghi gri_daily.csv`,
  );
}

main().catch((err) => {
  console.error("LỖI:", err);
  process.exit(1);
});
