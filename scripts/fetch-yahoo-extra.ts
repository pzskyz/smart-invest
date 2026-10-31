/**
 * B2-N12 (mục D) — Yahoo Finance: tỷ giá USD/VND, vàng thế giới, VIX 5 năm đầy đủ.
 *
 * Cách dùng:
 *   npx tsx scripts/fetch-yahoo-extra.ts
 *
 * Gia hạn (ghi đè) 3 file có sẵn từ B3-N04 lên phạm vi 2020-01-01 → hiện tại
 * (B3-N04 dùng range=5y nên chỉ thấy ~2023-01 trở đi; kỹ thuật period1/period2
 * của B2-N09 lấy được đủ 2020→2026). Cột chuẩn date,ticker,close,open,high,low,volume.
 * KHÔNG key, KHÔNG credential.
 */

import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "research", "data");
const UA = "Mozilla/5.0";

const MIN_DATE = "2020-01-01";
const P1 = Math.floor(new Date("2020-01-01T00:00:00Z").getTime() / 1000);
const P2 = Math.floor(new Date("2026-11-01T23:59:59Z").getTime() / 1000);

// [ticker Yahoo URL-encoded, file, ticker CSV]
const TARGETS: Array<[string, string, string]> = [
  ["USDVND%3DX", "usdvnd.csv", "USDVND"],
  ["GC%3DF", "gold_gc.csv", "GC=F"],
  ["%5EVIX", "vix.csv", "VIX"],
];

interface ChartResult {
  timestamp?: number[];
  indicators?: { quote?: Array<{ close?: (number | null)[]; open?: (number | null)[]; high?: (number | null)[]; low?: (number | null)[]; volume?: (number | null)[] }> };
}

async function fetchYahoo(quote: string): Promise<ChartResult | null> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${quote}?period1=${P1}&period2=${P2}&interval=1d`;
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
  if (!res.ok) return null;
  const body = (await res.json()) as { chart?: { result?: ChartResult[] } };
  return body.chart?.result?.[0] ?? null;
}

function toRows(r: ChartResult, csvTicker: string): string[] {
  const ts = r.timestamp ?? [];
  const q = r.indicators?.quote?.[0] ?? {};
  const rows = ["date,ticker,close,open,high,low,volume"];
  for (let i = 0; i < ts.length; i++) {
    const date = new Date(ts[i] * 1000).toISOString().slice(0, 10);
    if (date < MIN_DATE) continue;
    const close = q.close?.[i];
    if (close === null || close === undefined) continue;
    const v = q.volume?.[i] ?? 0;
    rows.push(
      `${date},${csvTicker},${close},${q.open?.[i] ?? ""},${q.high?.[i] ?? ""},${q.low?.[i] ?? ""},${v}`,
    );
  }
  return rows;
}

async function main(): Promise<void> {
  for (const [quote, file, ticker] of TARGETS) {
    try {
      const r = await fetchYahoo(quote);
      if (!r) {
        console.log(`${file}: FAIL (Yahoo không trả result)`);
        continue;
      }
      const rows = toRows(r, ticker);
      if (rows.length <= 1) {
        console.log(`${file}: FAIL (0 phiên sau lọc)`);
        continue;
      }
      writeFileSync(join(DATA_DIR, file), rows.join("\n") + "\n", "utf8");
      console.log(`${file}: ${rows.length - 1} dòng (${rows[1]?.split(",")[0]} → ${rows[rows.length - 1]?.split(",")[0]})`);
    } catch (e) {
      console.log(`${file}: FAIL ${(e as Error).message}`);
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
