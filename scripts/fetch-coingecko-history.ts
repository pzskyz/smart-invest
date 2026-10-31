/**
 * B2-N12 (mục B) — Dataset crypto history từ CoinGecko free API.
 *
 * Cách dùng:
 *   npx tsx scripts/fetch-coingecko-history.ts
 *
 * Sinh research/data/crypto_<coin>.csv (cột chuẩn date,ticker,close,open,high,low,volume;
 * open/high/low để 0 vì market_chart chỉ trả price+volume).
 *
 * Free tier: `days=365` chắc chắn chạy demo; `days=max` trả toàn bộ lịch sử
 * (BTC từ 2013) — script thử max trước, nếu fail/rỗng thì lùi về 365.
 * KHÔNG key, KHÔNG credential. Rate limit free ~10-30 call/phút → 10 coin
 * chạy tuần tự đủ an toàn.
 */

import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "research", "data");
const UA = "Mozilla/5.0";

// Coin phổ biến: ticker CSV → CoinGecko id.
const COINS: Array<[string, string]> = [
  ["BTC", "bitcoin"],
  ["ETH", "ethereum"],
  ["USDT", "tether"],
  ["BNB", "binancecoin"],
  ["SOL", "solana"],
  ["XRP", "ripple"],
  ["ADA", "cardano"],
  ["DOGE", "dogecoin"],
];

interface MarketChartPoint {
  price: number; // [timestampMs, price]
  volume?: number; // [timestampMs, volume]
}

async function fetchMarketChart(id: string, days: string): Promise<{ prices: MarketChartPoint["price"][]; volumes: MarketChartPoint["volume"][] } | null> {
  const url = `https://api.coingecko.com/api/v3/coins/${id}/market_chart?vs_currency=usd&days=${days}&interval=daily`;
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
  if (!res.ok) return null;
  const body = (await res.json()) as { prices?: [number, number][]; total_volumes?: [number, number][] };
  if (!Array.isArray(body.prices) || body.prices.length === 0) return null;
  return { prices: body.prices, volumes: body.total_volumes ?? [] };
}

async function fetchCoin(id: string, ticker: string): Promise<{ rows: string[]; days: string; n: number } | null> {
  // Thử days=max trước (nhiều dữ liệu nhất); fail → 365.
  for (const days of ["max", "365"]) {
    try {
      const chart = await fetchMarketChart(id, days);
      if (!chart) continue;
      const rows = ["date,ticker,close,open,high,low,volume"];
      for (let i = 0; i < chart.prices.length; i++) {
        const [tsMs, price] = chart.prices[i];
        const date = new Date(tsMs).toISOString().slice(0, 10);
        const vol = chart.volumes[i]?.[1] ?? 0;
        rows.push(`${date},${ticker},${price},0,0,0,${Math.round(vol)}`);
      }
      return { rows, days, n: rows.length - 1 };
    } catch {
      // thử days kế tiếp
    }
  }
  return null;
}

async function main(): Promise<void> {
  for (const [ticker, id] of COINS) {
    const out = await fetchCoin(id, ticker);
    if (out === null) {
      console.log(`crypto_${ticker.toLowerCase()}.csv: FAIL (Cả max và 365 đều lỗi/rỗng)`);
      continue;
    }
    const file = join(DATA_DIR, `crypto_${ticker.toLowerCase()}.csv`);
    writeFileSync(file, out.rows.join("\n") + "\n", "utf8");
    const first = out.rows[1]?.split(",")[0];
    const last = out.rows[out.rows.length - 1]?.split(",")[0];
    console.log(`crypto_${ticker.toLowerCase()}.csv: ${out.n} dòng (${first} → ${last}) days=${out.days}`);
    // Nghỉ 20s giữa các coin — market_chart nặng hơn simple/price, free tier
    // dính 429 nhanh (12s vẫn bị với chuỗi liên tiếp).
    await new Promise((r) => setTimeout(r, 20_000));
  }
}

const isMain =
  typeof process !== "undefined" &&
  process.argv[1] !== undefined &&
  fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  void main();
}
