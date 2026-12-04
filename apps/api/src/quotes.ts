/**
 * Lấy giá hiện tại nhiều nguồn: FireAnt (cần FIREANT_TOKEN) → CafeF bảng giá → CoinGecko.
 * Mọi giá cổ phiếu VN trả về theo VND NGUYÊN; crypto theo USD.
 * (si-market-valuation: tách khỏi routes/moduleA.ts để định giá thị trường dùng chung.)
 */

export type QuoteResult = { price: string; source: string };
export type QuoteFetcher = (symbol: string) => Promise<QuoteResult | null>;

// Fetch giá hiện tại từ FireAnt API (lấy phiên gần nhất)
// Token đọc từ process.env.FIREANT_TOKEN — KHÔNG hardcode.
async function fetchFireAntQuote(symbol: string): Promise<{ price: string; source: string } | null> {
  const token = process.env.FIREANT_TOKEN;
  if (!token) {
    throw new Error("FIREANT_TOKEN chưa set — cần token để lấy giá thật");
  }
  // si-market-valuation: endpoint BẮT BUỘC startDate/endDate (thiếu → 404 "No HTTP resource").
  // priceClose tính bằng NGHÌN VND (vd 45.6) → × 1000 ra VND nguyên như CafeF.
  const end = new Date();
  const start = new Date(end.getTime() - 14 * 24 * 60 * 60 * 1000);
  const d = (x: Date) => x.toISOString().slice(0, 10);
  const url =
    `https://restv2.fireant.vn/symbols/${encodeURIComponent(symbol)}/historical-quotes` +
    `?startDate=${d(start)}&endDate=${d(end)}&offset=0&limit=20`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`FireAnt API lỗi: HTTP ${res.status}`);
  }
  const rows = (await res.json()) as Array<{ date?: string; priceClose?: number }>;
  if (!Array.isArray(rows) || rows.length === 0) return null; // mã không có trên FireAnt (vd crypto) → nguồn kế
  const latest = rows
    .filter((r) => typeof r.priceClose === "number" && r.priceClose > 0)
    .sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")))[0];
  if (!latest) return null;
  return { price: String(Math.round((latest.priceClose as number) * 1000)), source: "fireant" };
}

// Fallback: Fetch giá hiện tại từ CafeF bangGia JSON (không cần auth)
// API: https://banggia.cafef.vn/stockhandler.ashx?center={1|2}&index=false
//   center=1 = HOSE, center=2 = HNX, field "a" = ticker, field "l" = giá khớp (đơn vị: nghìn VND)
//   → nhân 1000 để ra giá VND nguyên (khớp price_snapshot.price vẫn lưu VND nguyên)
//
// B2-N12: load TOÀN BỘ board (HOSE 400 + HNX ~307 ticker) 1 lần rồi tra cứu
// in-memory, cache TTL 60s — nhiều user liên tiếp vẫn chỉ ≤2 request/phút tới
// CafeF, và mọi ticker VN (kể cả ticker lạ) đều quote được.

const CAFE_F_BOARD_TTL_MS = 60_000;

let cafeFBoard: { rows: Array<{ a?: string; l?: number }>; fetchedAt: number } | null = null;

async function fetchCafeFBoard(): Promise<Array<{ a?: string; l?: number }>> {
  if (cafeFBoard && Date.now() - cafeFBoard.fetchedAt < CAFE_F_BOARD_TTL_MS) {
    return cafeFBoard.rows;
  }
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rows: Array<{ a?: string; l?: number }> = [];
  for (const center of ["1", "2"]) {
    try {
      const url = `https://banggia.cafef.vn/stockhandler.ashx?center=${center}&index=false&curTime=${dateStr}`;
      const res = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36",
          "Accept": "application/json, text/plain, */*",
        },
      });
      if (!res.ok) continue;
      const arr = (await res.json()) as Array<{ a?: string; l?: number }>;
      if (Array.isArray(arr)) rows.push(...arr);
    } catch {
      // thử center kế tiếp
    }
  }
  // Chỉ cache khi lấy được ít nhất 1 center — tránh cache rỗng 60s khi CafeF lỗi nhất thời.
  if (rows.length > 0) {
    cafeFBoard = { rows, fetchedAt: Date.now() };
  }
  return rows;
}

async function fetchVietStockQuote(symbol: string): Promise<{ price: string; source: string } | null> {
  const sym = symbol.toUpperCase();
  const rows = await fetchCafeFBoard();
  const row = rows.find((d) => d?.a === sym);
  if (row && typeof row.l === "number" && row.l > 0) {
    // "l" = nghìn VND → VND nguyên (vd 12.9 -> 12,900)
    return { price: String(Math.round(row.l * 1000)), source: "cafef" };
  }
  return null;
}

/** Test helper: xóa cache board CafeF (vitest cần cache sạch giữa các test). */
export function resetCafeFBoardCache(): void {
  cafeFBoard = null;
}

// CoinGecko free API (không key): ticker crypto → CoinGecko id.
// Giữ map nhỏ 5-10 coin phổ biến; mã lạ → null (route trả 404).
const COINGECKO_IDS: Record<string, string> = {
  BTC: "bitcoin",
  ETH: "ethereum",
  USDT: "tether",
  BNB: "binancecoin",
  SOL: "solana",
  XRP: "ripple",
  ADA: "cardano",
  DOGE: "dogecoin",
};

// Giá crypto theo USD (item crypto có qty theo coin, price theo USD theo
// CLASS_DEFAULTS — KHÔNG tự quy VND). Endpoint free:
// GET /api/v3/simple/price?ids={id}&vs_currencies=usd
export async function fetchCoinGeckoQuote(symbol: string): Promise<{ price: string; source: string } | null> {
  const id = COINGECKO_IDS[symbol.toUpperCase()];
  if (!id) return null;
  const url = `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(id)}&vs_currencies=usd`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0",
      "Accept": "application/json",
    },
  });
  if (!res.ok) return null;
  const body = (await res.json()) as Record<string, { usd?: number }>;
  const usd = body[id]?.usd;
  if (typeof usd !== "number" || usd <= 0) return null;
  return { price: String(usd), source: "coingecko" };
}

// Cố gắng lấy giá từ nhiều nguồn: FireAnt (nếu có token) → CafeF → CoinGecko
export async function fetchQuoteMultiSource(symbol: string): Promise<{ price: string; source: string } | null> {
  // Thử FireAnt trước nếu có token
  if (process.env.FIREANT_TOKEN) {
    try {
      const fa = await fetchFireAntQuote(symbol);
      if (fa) return fa; // rỗng → thử nguồn kế (trước đây trả null luôn → crypto 404)
    } catch (e) {
      console.warn(`FireAnt failed for ${symbol}:`, e instanceof Error ? e.message : e);
    }
  }
  // Fallback 1: CafeF (cổ phiếu VN — sẽ miss với crypto)
  const cafef = await fetchVietStockQuote(symbol);
  if (cafef) return cafef;
  // Fallback 2: CoinGecko (crypto free, không key)
  return fetchCoinGeckoQuote(symbol);
}
