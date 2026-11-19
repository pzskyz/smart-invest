/**
 * B2-N12 (mục D) — Yahoo Finance: tỷ giá USD/VND, vàng thế giới, VIX 5 năm đầy đủ.
 *
 * Cách dùng:
 *   npx tsx scripts/fetch-yahoo-extra.ts
 *
 * B3-N43 L1: refresh đủ 12 target Yahoo (hằng số chung YAHOO_REFRESH_TARGETS
 * từ engine — 11 ticker giá Market/Macro + USDVND), period2 = thời điểm chạy
 * (period2 cũ là ngày cứng — đã bỏ); ghi xong mà ngày cuối KHÔNG tiến → WARN bắt lỗi
 * im lặng kiểu E2. Yêu cầu dist engine đã build (wrapper gri-daily tự build).
 * Cột chuẩn date,ticker,close,open,high,low,volume. KHÔNG key, KHÔNG credential.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  YAHOO_REFRESH_TARGETS,
  refreshProgressWarning,
} from "@smart-invest/backtest";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "research", "data");
const UA = "Mozilla/5.0";

const MIN_DATE = "2020-01-01";
const P1 = Math.floor(new Date("2020-01-01T00:00:00Z").getTime() / 1000);
// B3-N43 L1: P2 = THỜI ĐIỂM CHẠY (period2 cũ là ngày cứng — lỗi im lặng E2:
// script chạy OK hằng ngày nhưng dữ liệu dừng 30/10).
const P2 = Math.floor(Date.now() / 1000);

// B3-N43 L1: danh sách refresh = HẰNG SỐ CHUNG từ engine (12 target — 11
// ticker giá + USDVND); KHÔNG giữ danh sách riêng trong script.
const TARGETS = YAHOO_REFRESH_TARGETS;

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
  // B3-N43b: target giờ là object {quote,file,ticker} (YahooRefreshTarget từ engine)
  // — destructuring cũ kiểu tuple làm sập script thật (TypeError "not iterable").
  for (const { quote, file, ticker } of TARGETS) {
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
      const csvText = rows.join("\n") + "\n";
      // B3-N43 L1: bắt lỗi im lặng — ghi xong mà ngày cuối KHÔNG tiến → WARN
      // (file cũ đọc trước khi ghi đè).
      let oldCsv: string | null = null;
      try {
        oldCsv = readFileSync(join(DATA_DIR, file), "utf8");
      } catch {
        oldCsv = null; // lần đầu chưa có file
      }
      writeFileSync(join(DATA_DIR, file), csvText, "utf8");
      console.log(`${file}: ${rows.length - 1} dòng (${rows[1]?.split(",")[0]} → ${rows[rows.length - 1]?.split(",")[0]})`);
      const warn = refreshProgressWarning(file, oldCsv, csvText);
      if (warn) console.log(warn);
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
