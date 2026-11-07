/**
 * B3-N08b — Lấy VN-Index + VN30 lịch sử 5 năm từ FireAnt API.
 *
 * Cách dùng:
 *   FIREANT_TOKEN=<jwt> npx tsx scripts/fetch-fireant.ts
 *
 * Token lấy từ GET https://fireant.vn/api/auth/session (field "accessToken").
 * KHÔNG hardcode token, KHÔNG commit token — chỉ đọc từ process.env.FIREANT_TOKEN.
 *
 * Nguồn: restv2.fireant.vn/symbols/{SYMBOL}/historical-quotes
 * Auth:  Bearer <FIREANT_TOKEN>
 */

import { writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

const FIREANT_HOST = "https://restv2.fireant.vn";
const START_DATE = "2020-01-01";
// B3-N17: END_DATE động — mặc định HÔM NAY (cron refresh hằng ngày cần
// phiên mới nhất); có thể ghi đè bằng env FIREANT_END_DATE (YYYY-MM-DD).
const END_DATE = process.env.FIREANT_END_DATE ?? new Date().toISOString().slice(0, 10);
// B3-N17: 3000 — đủ 2020→hôm nay (~1710 phiên; API hỗ trợ tới 10000
// theo verify B3-N08b). LIMIT 1500 cũ cắt mất phiên mới khi history dài hơn.
const LIMIT = 3000;

// FireAnt trả mảng JSON phẳng, mỗi phần tử là 1 phiên.
// Field mapping: priceOpen→open, priceHigh→high, priceLow→low,
// priceClose→close, totalVolume→volume. Date dạng ISO "2025-10-29T00:00:00".
interface FireAntQuote {
  date: string;
  symbol: string;
  priceOpen: number;
  priceHigh: number;
  priceLow: number;
  priceClose: number;
  totalVolume: number;
  [key: string]: unknown;
}

/**
 * Gọi FireAnt API lấy historical quotes cho 1 symbol.
 */
async function fetchHistoricalQuotes(
  symbol: string,
  token: string,
): Promise<FireAntQuote[]> {
  const url =
    `${FIREANT_HOST}/symbols/${encodeURIComponent(symbol)}/historical-quotes` +
    `?startDate=${START_DATE}&endDate=${END_DATE}&limit=${LIMIT}`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `FireAnt API ${symbol}: HTTP ${res.status} ${res.statusText} — ${body.slice(0, 200)}`,
    );
  }

  const data = (await res.json()) as FireAntQuote[];
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error(`FireAnt API ${symbol}: không có dữ liệu trả về`);
  }
  return data;
}

/**
 * Convert FireAnt quotes → CSV chuẩn date,ticker,close,open,high,low,volume.
 */
function quotesToCsv(quotes: FireAntQuote[], ticker: string): string {
  // FireAnt trả theo thứ tự mới nhất → cũ; đảo để cũ → mới (giống B3-N04 format)
  const sorted = [...quotes].sort((a, b) => a.date.localeCompare(b.date));

  const header = "date,ticker,close,open,high,low,volume";
  const rows = sorted.map((q) => {
    // Date dạng "2025-10-29T00:00:00" → "2025-10-29"
    const date = q.date.split("T")[0];
    return `${date},${ticker},${q.priceClose},${q.priceOpen},${q.priceHigh},${q.priceLow},${q.totalVolume}`;
  });
  return [header, ...rows].join("\n") + "\n";
}

async function main(): Promise<void> {
  const token = process.env.FIREANT_TOKEN;
  if (!token) {
    console.error(
      "THIẾU FIREANT_TOKEN.\n" +
        "Lấy token: mở https://fireant.vn/api/auth/session trong browser (đã đăng nhập),\n" +
        "copy field accessToken, rồi chạy:\n" +
        "  FIREANT_TOKEN=<token> npx tsx scripts/fetch-fireant.ts",
    );
    process.exit(1);
  }

  const dataDir = join(__dirname, "..", "research", "data");
  mkdirSync(dataDir, { recursive: true });

  const symbols: Array<{ symbol: string; ticker: string; file: string }> = [
    { symbol: "VNINDEX", ticker: "VNINDEX", file: "vnindex.csv" },
    { symbol: "VN30", ticker: "VN30", file: "vn30.csv" },
  ];

  for (const { symbol, ticker, file } of symbols) {
    console.log(`Đang lấy ${symbol} (${START_DATE} → ${END_DATE}, limit=${LIMIT})...`);
    const quotes = await fetchHistoricalQuotes(symbol, token);
    const csv = quotesToCsv(quotes, ticker);
    const outPath = join(dataDir, file);
    writeFileSync(outPath, csv, "utf-8");

    // FireAnt trả mới nhất → cũ; first = cuối mảng (cũ nhất), last = đầu mảng (mới nhất)
    const firstDate = quotes[quotes.length - 1]?.date?.split("T")[0] ?? "?";
    const lastDate = quotes[0]?.date?.split("T")[0] ?? "?";
    const sizeKb = (Buffer.byteLength(csv, "utf-8") / 1024).toFixed(1);
    console.log(
      `  → ${file}: ${quotes.length} phiên, ${firstDate} → ${lastDate}, ${sizeKb}KB`,
    );
  }

  console.log("\nXong. CSV đã lưu vào research/data/");
}

main().catch((err) => {
  console.error("LỖI:", err);
  process.exit(1);
});
