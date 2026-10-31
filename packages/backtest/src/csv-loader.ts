import { promises as fs } from "node:fs";
import { join, dirname, resolve } from "node:path";
import type { PriceRow, PriceSeries } from "@smart-invest/shared";

/**
 * Đọc 1 file CSV (format: date,ticker,close,open,high,low,volume)
 * trả về PriceSeries đã sort theo date ascending.
 *
 * @param filePath — đường dẫn tuyệt đối tới file CSV
 */
export async function loadCsv(filePath: string): Promise<PriceSeries> {
  const raw = await fs.readFile(filePath, "utf-8");
  const rows = parseCsv(raw);
  if (rows.length === 0) {
    throw new Error(`CSV rỗng: ${filePath}`);
  }
  const ticker = rows[0].ticker;
  return { ticker, rows };
}

/**
 * Đọc nhiều file CSV, trả về Map<ticker, PriceSeries>.
 *
 * @param dir — thư mục chứa CSV (thường là research/data/)
 * @param tickers — danh sách ticker cần load (tên file = <ticker lowercase>.csv
 *                  hoặc map tên file tự đoán)
 */
export async function loadCsvDir(
  dir: string,
  fileNames?: string[],
): Promise<Map<string, PriceSeries>> {
  const result = new Map<string, PriceSeries>();
  const actualNames = fileNames ?? (await listCsvs(dir));
  for (const name of actualNames) {
    const full = join(dir, name);
    // Skip file CSV không phải chuỗi giá (vd events_geopolitical.csv — dataset sự kiện R14
    // có header date,event,category... không có cột ticker/close) — không throw để dir chung vẫn load được.
    if (!(await hasPriceHeader(full))) continue;
    const series = await loadCsv(full);
    result.set(series.ticker, series);
  }
  return result;
}

/** Kiểm tra file CSV có header chuẩn chuỗi giá (ticker + close) không */
async function hasPriceHeader(filePath: string): Promise<boolean> {
  const raw = await fs.readFile(filePath, "utf-8");
  const header = raw.slice(0, raw.indexOf("\n") + 1 || raw.length).split(",").map((h) => h.trim().toLowerCase());
  return header.includes("ticker") && header.includes("close");
}

/** Liệt kê tất cả file *.csv trong thư mục */
async function listCsvs(dir: string): Promise<string[]> {
  const entries = await fs.readdir(dir);
  return entries.filter((f) => f.endsWith(".csv")).sort();
}

/** Parse CSV text → PriceRow[] (xử lý header + quote đơn giản) */
function parseCsv(raw: string): PriceRow[] {
  const lines = raw.trim().split("\n");
  if (lines.length < 2) return [];

  // header: date,ticker,close,open,high,low,volume
  const header = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const idx = {
    date: header.indexOf("date"),
    ticker: header.indexOf("ticker"),
    close: header.indexOf("close"),
    open: header.indexOf("open"),
    high: header.indexOf("high"),
    low: header.indexOf("low"),
    volume: header.indexOf("volume"),
  };

  const rows: PriceRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(",");
    if (cols.length < 3) continue;
    const date = cols[idx.date]?.trim();
    const ticker = cols[idx.ticker]?.trim();
    const close = Number(cols[idx.close]);
    if (!date || !ticker || !Number.isFinite(close)) continue;
    rows.push({
      date,
      ticker,
      close,
      open: idx.open >= 0 ? Number(cols[idx.open]) || close : close,
      high: idx.high >= 0 ? Number(cols[idx.high]) || close : close,
      low: idx.low >= 0 ? Number(cols[idx.low]) || close : close,
      volume: idx.volume >= 0 ? Number(cols[idx.volume]) || 0 : 0,
    });
  }
  // sort ascending theo date
  rows.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return rows;
}

/**
 * Tìm thư mục research/data/ từ 1 path bất kỳ (đi lên cho tới khi thấy).
 * Dùng cho test: từ packages/backtest/test/ → ../../research/data/
 */
export async function findResearchDataDir(fromPath: string): Promise<string> {
  let dir = dirname(resolve(fromPath));
  for (let i = 0; i < 10; i++) {
    const candidate = join(dir, "research", "data");
    try {
      const stat = await fs.stat(candidate);
      if (stat.isDirectory()) return candidate;
    } catch {
      // chưa tìm thấy, đi lên tiếp
    }
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return join(process.cwd(), "research", "data");
}
