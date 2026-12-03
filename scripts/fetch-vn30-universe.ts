/**
 * K3 — Lấy dữ liệu "vũ trụ VN30" cho bộ lọc theo hồ sơ.
 *
 *   FIREANT_TOKEN=<jwt> npx tsx scripts/fetch-vn30-universe.ts
 *
 * 1. Danh sách thành phần VN30: SSI iBoard (công khai) → dự phòng VNDIRECT finfo.
 * 2. Ngành (ICB) mỗi mã: FireAnt /symbols/{S}/profile (icbCode 4 chữ số kiểu cũ).
 * 3. Giá đóng cửa + khối lượng từ START_DATE: FireAnt historical-quotes (giá NGHÌN VND → × 1000).
 *
 * Ghi (atomic, tmp → rename) vào research/data:
 *   vn30_universe.csv  symbol,exchange,icb_code,sector,list_source,fetched_at
 *   vn30_stocks.csv    date,ticker,close,adj_close,value
 *     close     = giá đóng cửa VND nguyên (chưa điều chỉnh)
 *     adj_close = close / adjRatio (FireAnt) — đã điều chỉnh cổ tức/chia tách, dùng tính lợi suất/biến động
 *     value     = giá trị khớp lệnh trong phiên (VND, FireAnt totalValue) — dùng đo thanh khoản
 *   vn30_fundamentals.csv  symbol,as_of,pe,eps,market_cap,dividend_yield,shares_outstanding,
 *                          foreign_ownership,sales_ttm,net_profit_ttm,source  (FireAnt /symbols/{S}/fundamental;
 *                          K2 — dữ kiện có nguồn + ngày; lỗi từng mã → bỏ trống dòng đó)
 * KHÔNG hardcode token; chỉ đọc process.env.FIREANT_TOKEN.
 */
import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.VN30_DATA_DIR ?? join(__dirname, "..", "research", "data");
const START_DATE = process.env.VN30_START_DATE ?? "2022-01-01";
const END_DATE = new Date().toISOString().slice(0, 10);
const FIREANT = "https://restv2.fireant.vn";
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36";

/** ICB kiểu cũ (4 chữ số): tài chính tách theo 2 chữ số, còn lại theo chữ số đầu. */
export function sectorFromIcb(icb: string | null | undefined): string {
  const c = String(icb ?? "").trim();
  if (!/^\d{4}$/.test(c)) return "Khác";
  const two: Record<string, string> = { "83": "Ngân hàng", "85": "Bảo hiểm", "86": "Bất động sản", "87": "Dịch vụ tài chính" };
  if (two[c.slice(0, 2)]) return two[c.slice(0, 2)]!;
  const one: Record<string, string> = {
    "0": "Dầu khí", "1": "Nguyên vật liệu", "2": "Công nghiệp", "3": "Hàng tiêu dùng", "4": "Y tế",
    "5": "Dịch vụ tiêu dùng", "6": "Viễn thông", "7": "Tiện ích", "8": "Tài chính", "9": "Công nghệ",
  };
  return one[c[0]!] ?? "Khác";
}

async function getJson(url: string, headers: Record<string, string> = {}): Promise<unknown> {
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json", ...headers } });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  return res.json();
}

async function constituents(): Promise<{ symbols: Array<{ symbol: string; exchange: string }>; source: string }> {
  try {
    const j = (await getJson("https://iboard-query.ssi.com.vn/stock/group/VN30")) as { data?: Array<{ stockSymbol?: string; exchange?: string }> };
    const s = (j.data ?? []).filter((d) => d.stockSymbol).map((d) => ({ symbol: d.stockSymbol!.toUpperCase(), exchange: (d.exchange ?? "hose").toUpperCase() }));
    if (s.length >= 25) return { symbols: s, source: "ssi-iboard" };
    console.warn(`SSI trả ${s.length} mã — thử nguồn dự phòng`);
  } catch (e) {
    console.warn("SSI lỗi:", e instanceof Error ? e.message : e);
  }
  const j = (await getJson("https://api-finfo.vndirect.com.vn/v4/stocks?q=indexCode:VN30&size=50")) as { data?: Array<{ code?: string; floor?: string }> };
  const s = (j.data ?? []).filter((d) => d.code).map((d) => ({ symbol: d.code!.toUpperCase(), exchange: (d.floor ?? "HOSE").toUpperCase() }));
  if (s.length < 25) throw new Error(`Cả 2 nguồn danh sách VN30 đều thiếu (${s.length} mã)`);
  return { symbols: s, source: "vndirect-finfo" };
}

function writeAtomic(path: string, content: string): void {
  const tmp = `${path}.tmp-${process.pid}`;
  writeFileSync(tmp, content, "utf-8");
  renameSync(tmp, path);
}

async function main(): Promise<void> {
  const token = process.env.FIREANT_TOKEN;
  if (!token) {
    console.error("THIẾU FIREANT_TOKEN (xem scripts/fetch-fireant.ts để lấy token).");
    process.exit(1);
  }
  const auth = { Authorization: `Bearer ${token}` };
  mkdirSync(DATA_DIR, { recursive: true });
  const { symbols, source } = await constituents();
  console.log(`VN30: ${symbols.length} mã từ ${source}`);
  const fetchedAt = new Date().toISOString();
  const uni: string[] = ["symbol,exchange,icb_code,sector,list_source,fetched_at"];
  const px: string[] = ["date,ticker,close,adj_close,value"];
  const failed: string[] = [];
  const fund: string[] = ["symbol,as_of,pe,eps,market_cap,dividend_yield,shares_outstanding,foreign_ownership,sales_ttm,net_profit_ttm,source"];
  const asOf = END_DATE;
  const n = (x: unknown): string => (typeof x === "number" && Number.isFinite(x) ? String(x) : "");
  for (const { symbol, exchange } of symbols.sort((a, b) => a.symbol.localeCompare(b.symbol))) {
    try {
      const prof = (await getJson(`${FIREANT}/symbols/${symbol}/profile`, auth)) as { icbCode?: string };
      const q = (await getJson(
        `${FIREANT}/symbols/${symbol}/historical-quotes?startDate=${START_DATE}&endDate=${END_DATE}&offset=0&limit=3000`,
        auth,
      )) as Array<{ date: string; priceClose: number; adjRatio?: number; totalValue?: number }>;
      if (!Array.isArray(q) || q.length === 0) throw new Error("không có giá");
      const rows = [...q].sort((a, b) => a.date.localeCompare(b.date));
      for (const r of rows) {
        if (!(r.priceClose > 0)) continue;
        const ratio = r.adjRatio && r.adjRatio > 0 ? r.adjRatio : 1;
        const close = r.priceClose * 1000;
        px.push(`${r.date.slice(0, 10)},${symbol},${Math.round(close)},${(close / ratio).toFixed(2)},${Math.round(r.totalValue ?? 0)}`);
      }
      try {
        const f = (await getJson(`${FIREANT}/symbols/${symbol}/fundamental`, auth)) as Record<string, unknown>;
        fund.push(
          [symbol, asOf, n(f.pe), n(f.eps), n(f.marketCap), n(f.dividendYield), n(f.sharesOutstanding), n(f.foreignOwnership), n(f.sales_TTM), n(f.netProfit_TTM), "fireant"].join(","),
        );
      } catch (e) {
        console.warn(`  ${symbol} fundamental lỗi:`, e instanceof Error ? e.message : e);
      }
      uni.push(`${symbol},${exchange},${prof.icbCode ?? ""},${sectorFromIcb(prof.icbCode)},${source},${fetchedAt}`);
      console.log(`  ${symbol}: ${rows.length} phiên, ngành ${sectorFromIcb(prof.icbCode)}`);
    } catch (e) {
      failed.push(symbol);
      console.warn(`  ${symbol} LỖI:`, e instanceof Error ? e.message : e);
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  if (uni.length - 1 < 25) throw new Error(`Chỉ lấy được ${uni.length - 1} mã — KHÔNG ghi đè dữ liệu cũ`);
  writeAtomic(join(DATA_DIR, "vn30_universe.csv"), uni.join("\n") + "\n");
  writeAtomic(join(DATA_DIR, "vn30_stocks.csv"), px.join("\n") + "\n");
  if (fund.length > 1) writeAtomic(join(DATA_DIR, "vn30_fundamentals.csv"), fund.join("\n") + "\n");
  console.log(`Xong: ${uni.length - 1} mã, ${px.length - 1} dòng giá${failed.length ? `; lỗi: ${failed.join(", ")}` : ""}`);
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
