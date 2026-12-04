/**
 * Đọc dữ liệu tham khảo mới nhất từ `research/data` (CSV do pipeline dữ liệu của repo sinh ra):
 * tỷ giá USD/VND và giá vàng kỳ hạn thế giới (GC=F, USD/troy ounce).
 *
 * Mỗi hàm trả `{ value, date }` của dòng MỚI NHẤT, hoặc null nếu thiếu tệp / không có dòng hợp lệ.
 * Không gọi mạng — nguồn có sẵn, tái lập được.
 */
import { promises as fs } from "node:fs";
import { join } from "node:path";

const USDVND_CSV = "usdvnd.csv";
const GOLD_GC_CSV = "gold_gc.csv";

async function latestClose(dataDir: string, file: string): Promise<{ value: number; date: string } | null> {
  try {
    const raw = await fs.readFile(join(dataDir, file), "utf-8");
    const lines = raw.trim().split("\n");
    let latest: { value: number; date: string } | null = null;
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i]!.split(",");
      const date = cols[0]?.trim();
      const value = Number(cols[2]);
      if (/^\d{4}-\d{2}-\d{2}$/.test(date ?? "") && Number.isFinite(value) && value > 0) {
        if (!latest || date! >= latest.date) latest = { value, date: date! };
      }
    }
    return latest;
  } catch {
    return null;
  }
}

/** Tỷ giá USD/VND gần nhất (cột close). */
export async function latestUsdVndRate(dataDir: string): Promise<{ rate: number; date: string } | null> {
  const r = await latestClose(dataDir, USDVND_CSV);
  return r ? { rate: r.value, date: r.date } : null;
}

/** Giá vàng kỳ hạn GC=F gần nhất (USD / troy ounce, cột close). */
export async function latestGoldFuturesUsd(dataDir: string): Promise<{ usdPerOunce: number; date: string } | null> {
  const r = await latestClose(dataDir, GOLD_GC_CSV);
  return r ? { usdPerOunce: r.value, date: r.date } : null;
}
