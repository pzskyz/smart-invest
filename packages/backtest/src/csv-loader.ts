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

/** Hai (hoặc nhiều) file CSV cùng ticker — loader KHÔNG ghi đè thầm, luôn báo. */
export interface CsvTickerCollision {
  ticker: string;
  /** Tất cả file có ticker này (theo tên) */
  files: string[];
  /** File được giữ (chỉ khi policy "longest") */
  kept: string;
  /** Các file bị bỏ */
  dropped: string[];
  rule: string;
}

export type CsvCollisionPolicy = "error" | "longest";

export interface LoadCsvDirOptions {
  /**
   * Quy tắc khi 2 file cùng ticker:
   *  - "error": ném lỗi nêu rõ ticker + các file;
   *  - "longest": giữ chuỗi có NHIỀU DÒNG nhất (hòa → ngày cuối muộn hơn → tên file theo thứ tự chữ cái),
   *    ghi vào báo cáo collisions + cảnh báo console.
   * Mặc định: có danh sách file tường minh → "error" (gọi sai là lỗi); quét cả thư mục → "longest".
   */
  onCollision?: CsvCollisionPolicy;
}

export interface LoadCsvDirReport {
  series: Map<string, PriceSeries>;
  collisions: CsvTickerCollision[];
}

export const COLLISION_RULE_LONGEST =
  "giữ chuỗi nhiều dòng nhất; hòa → ngày cuối muộn hơn; hòa → tên file theo chữ cái";

/**
 * Như loadCsvDir nhưng trả thêm báo cáo ticker trùng giữa các file.
 */
export async function loadCsvDirWithReport(
  dir: string,
  fileNames?: string[],
  opts: LoadCsvDirOptions = {},
): Promise<LoadCsvDirReport> {
  const policy: CsvCollisionPolicy = opts.onCollision ?? (fileNames ? "error" : "longest");
  const actualNames = fileNames ?? (await listCsvs(dir));
  const byTicker = new Map<string, Array<{ file: string; series: PriceSeries }>>();
  for (const name of actualNames) {
    const full = join(dir, name);
    // Skip file CSV không phải chuỗi giá (vd events_geopolitical.csv — dataset sự kiện R14
    // có header date,event,category... không có cột ticker/close) — không throw để dir chung vẫn load được.
    if (!(await hasPriceHeader(full))) continue;
    const series = await loadCsv(full);
    const list = byTicker.get(series.ticker) ?? [];
    list.push({ file: name, series });
    byTicker.set(series.ticker, list);
  }

  const result = new Map<string, PriceSeries>();
  const collisions: CsvTickerCollision[] = [];
  for (const [ticker, list] of byTicker) {
    if (list.length === 1) {
      result.set(ticker, list[0].series);
      continue;
    }
    const files = list.map((x) => x.file);
    if (policy === "error") {
      throw new Error(
        `Ticker trùng giữa các file CSV: ${ticker} có trong ${files.join(", ")} — loader không ghi đè thầm. ` +
          "Chỉ liệt kê 1 file cho ticker này hoặc dùng onCollision: 'longest'.",
      );
    }
    const ranked = [...list].sort((x, y) => {
      const dn = y.series.rows.length - x.series.rows.length;
      if (dn !== 0) return dn;
      const lx = x.series.rows[x.series.rows.length - 1]?.date ?? "";
      const ly = y.series.rows[y.series.rows.length - 1]?.date ?? "";
      if (lx !== ly) return lx < ly ? 1 : -1;
      return x.file < y.file ? -1 : x.file > y.file ? 1 : 0;
    });
    const kept = ranked[0];
    result.set(ticker, kept.series);
    collisions.push({
      ticker,
      files,
      kept: kept.file,
      dropped: ranked.slice(1).map((x) => x.file),
      rule: COLLISION_RULE_LONGEST,
    });
  }
  return { series: result, collisions };
}

/**
 * Đọc nhiều file CSV, trả về Map<ticker, PriceSeries>.
 *
 * @param dir — thư mục chứa CSV (thường là research/data/)
 * @param fileNames — danh sách file cần load; bỏ trống = quét mọi *.csv chuỗi giá
 * @param opts — quy tắc khi ticker trùng giữa 2 file (xem LoadCsvDirOptions). Trùng ticker KHÔNG
 *   còn bị ghi đè thầm theo thứ tự tên file (lỗi cũ: crypto_btc.csv — 1 năm — đè btc_usd.csv — 6 năm).
 */
export async function loadCsvDir(
  dir: string,
  fileNames?: string[],
  opts: LoadCsvDirOptions = {},
): Promise<Map<string, PriceSeries>> {
  const { series, collisions } = await loadCsvDirWithReport(dir, fileNames, opts);
  for (const c of collisions) {
    console.warn(
      `[csv-loader] ticker ${c.ticker} trùng trong ${c.files.join(", ")} → giữ ${c.kept} (${c.rule}); bỏ ${c.dropped.join(", ")}`,
    );
  }
  return series;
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
