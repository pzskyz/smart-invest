/**
 * B2-N12 (mục C) — CPI Mỹ + Việt Nam hàng năm từ World Bank API (free, không key).
 *
 * Cách dùng:
 *   npx tsx scripts/fetch-worldbank-cpi.ts
 *
 * Sinh research/data/cpi_usa.csv + cpi_vietnam.csv — cột date,ticker,close
 * (close = CPI inflation %YoY hàng năm; ticker = CPI_USA / CPI_VNM).
 *
 * Hạn chế (ghi README): annual — thay FRED monthly bị block (B2-N09 nộp 7/8);
 * đủ cho bối cảnh vĩ mô backtest, KHÔNG đủ cho timing hàng tháng.
 */

import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "research", "data");
const UA = "Mozilla/5.0";

const TARGETS: Array<{ country: string; file: string; ticker: string }> = [
  { country: "USA", file: "cpi_usa.csv", ticker: "CPI_USA" },
  { country: "VNM", file: "cpi_vietnam.csv", ticker: "CPI_VNM" },
];

async function fetchCpi(country: string): Promise<Array<[string, number]>> {
  const url = `https://api.worldbank.org/v2/country/${country}/indicator/FP.CPI.TOTL.ZG?format=json&per_page=100`;
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${country}`);
  const body = (await res.json()) as [unknown, Array<{ date: string; value: number | null }> | null];
  const rows = body[1] ?? [];
  const out: Array<[string, number]> = [];
  for (const r of rows) {
    if (r.value === null) continue;
    out.push([r.date, r.value]);
  }
  out.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  return out;
}

async function main(): Promise<void> {
  for (const t of TARGETS) {
    try {
      const rows = await fetchCpi(t.country);
      const lines = ["date,ticker,close", ...rows.map(([y, v]) => `${y},${t.ticker},${v}`)];
      writeFileSync(join(DATA_DIR, t.file), lines.join("\n") + "\n", "utf8");
      console.log(`${t.file}: ${rows.length} dòng (${rows[0]?.[0] ?? "?"} → ${rows[rows.length - 1]?.[0] ?? "?"})`);
    } catch (e) {
      console.log(`${t.file}: FAIL ${(e as Error).message}`);
    }
  }
}

const isMain =
  typeof process !== "undefined" &&
  process.argv[1] !== undefined &&
  fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  void main();
}
