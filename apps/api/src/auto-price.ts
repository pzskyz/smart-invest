/**
 * si-assets-3 (D3) — định giá tự động theo LOẠI tài sản, trả giá theo ĐÚNG tiền tệ của khoản.
 *
 *  - Chứng khoán (mã VN): FireAnt → CafeF, giá VND. Tiền tệ khác VND → chưa hỗ trợ.
 *  - Crypto (BTC, ETH…): CoinGecko (USD). Khoản đang để VND → × tỷ giá USD/VND từ `usdvnd.csv`.
 *  - Vàng: giá vàng kỳ hạn thế giới GC=F (USD/troy ounce, `gold_gc.csv`) × tỷ giá USD/VND,
 *    quy ra VND theo đơn vị của khoản (chỉ = 3,75 g; lượng = 37,5 g; gram).
 *    ⚠ CHƯA gồm chênh lệch giá vàng trong nước (SJC, DOJI…) — người dùng phải tự đối chiếu.
 *  - Loại khác (bất động sản, xe…): không định giá tự động — nhập tay / định giá lại.
 *
 * Nguồn và thời điểm luôn đi kèm giá (`source`, `asOf`). Lỗi cụ thể (thiếu mã, hết tỷ giá,
 * dữ liệu quá cũ) được NÉM RA với thông điệp tiếng Việt để route báo đúng lý do từng mã.
 */
import { fetchCoinGeckoQuote, fetchQuoteMultiSource } from "./quotes.js";
import { latestGoldFuturesUsd, latestUsdVndRate } from "./research-data.js";
import { GOLD_UNIT_GRAMS, TROY_OUNCE_GRAMS, goldUnitCode } from "./snapshot-key.js";

/** Tỷ giá USD/VND cũ hơn mức này (ngày) thì không dùng để quy đổi — báo lỗi thay vì ra số sai. */
export const FX_RATE_MAX_AGE_DAYS = 7;

export interface AutoPriceInput {
  /** Mã (chứng khoán / coin); vàng không cần mã. */
  symbol?: string | null;
  classCode: string;
  /** Tiền tệ của khoản (asset_item.currency). */
  currency: string;
  unit?: string | null;
}

export interface AutoPrice {
  /** Giá theo tiền tệ của khoản (chuỗi để lưu numeric chính xác). */
  price: string;
  /** Nguồn + ngày dữ liệu, vd "coingecko×usdvnd@2026-12-03". */
  source: string;
  /** Thời điểm CỦA GIÁ (không phải lúc gọi API): nguồn sống → lúc lấy; dữ liệu CSV → ngày dữ liệu. */
  asOf: Date;
}

export type AutoPriceFetcher = (input: AutoPriceInput) => Promise<AutoPrice | null>;

export interface AutoPriceDeps {
  fetchStock?: (symbol: string) => Promise<{ price: string; source: string } | null>;
  fetchCrypto?: (symbol: string) => Promise<{ price: string; source: string } | null>;
  usdRate?: { rate: number; date: string } | null;
  goldUsd?: { usdPerOunce: number; date: string } | null;
  now?: Date;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const startOfDay = (date: string) => new Date(`${date}T00:00:00Z`);

function assertFreshRate(rate: { rate: number; date: string } | null | undefined, now: Date): { rate: number; date: string } {
  if (!rate) throw new Error("chưa có tỷ giá USD/VND (usdvnd.csv)");
  const ageDays = (now.getTime() - startOfDay(rate.date).getTime()) / DAY_MS;
  if (ageDays > FX_RATE_MAX_AGE_DAYS) {
    throw new Error(`tỷ giá USD/VND quá cũ (ngày ${rate.date}, ${Math.floor(ageDays)} ngày) — cần cập nhật dữ liệu`);
  }
  return rate;
}

/** Tạo hàm định giá tự động với các nguồn đã nạp sẵn (đọc CSV 1 lần cho cả lô). */
export function createAutoPriceFetcher(deps: AutoPriceDeps = {}): AutoPriceFetcher {
  const fetchStock = deps.fetchStock ?? fetchQuoteMultiSource;
  const fetchCrypto = deps.fetchCrypto ?? fetchCoinGeckoQuote;
  const now = deps.now ?? new Date();

  return async (input) => {
    const currency = (input.currency ?? "").trim().toUpperCase() || "VND";
    const symbol = (input.symbol ?? "").trim().toUpperCase();

    if (input.classCode === "securities") {
      if (!symbol) throw new Error("chưa có mã chứng khoán — bấm Sửa để thêm mã");
      if (currency !== "VND") throw new Error(`chưa hỗ trợ định giá tự động cho chứng khoán bằng ${currency}`);
      const q = await fetchStock(symbol);
      if (!q || !(Number(q.price) > 0)) return null;
      return { price: q.price, source: q.source, asOf: now };
    }

    if (input.classCode === "crypto") {
      if (!symbol) throw new Error("chưa có mã coin (vd BTC, ETH) — bấm Sửa để thêm mã");
      const q = await fetchCrypto(symbol);
      if (!q || !(Number(q.price) > 0)) return null;
      if (currency === "USD") return { price: q.price, source: q.source, asOf: now };
      const rate = assertFreshRate(deps.usdRate, now);
      const vnd = Math.round(Number(q.price) * rate.rate);
      return { price: String(vnd), source: `${q.source}×usdvnd@${rate.date}`, asOf: now };
    }

    if (input.classCode === "gold") {
      const gold = deps.goldUsd;
      if (!gold) throw new Error("chưa có dữ liệu giá vàng thế giới (gold_gc.csv)");
      const usdPerUnit = (gold.usdPerOunce / TROY_OUNCE_GRAMS) * GOLD_UNIT_GRAMS[goldUnitCode(input.unit)];
      if (currency === "USD") {
        return { price: usdPerUnit.toFixed(4), source: `gc-futures@${gold.date}`, asOf: startOfDay(gold.date) };
      }
      const rate = assertFreshRate(deps.usdRate, now);
      const vnd = Math.round(usdPerUnit * rate.rate);
      const asOf = startOfDay(gold.date < rate.date ? gold.date : rate.date);
      return { price: String(vnd), source: `gc-futures×usdvnd@${gold.date}/${rate.date}`, asOf };
    }

    throw new Error("loại tài sản này chưa định giá tự động — nhập tay hoặc định giá lại");
  };
}

/** Nạp dữ liệu tham khảo (tỷ giá + giá vàng) cho cả lô làm mới giá. */
export async function loadAutoPriceData(dataDir: string): Promise<Pick<AutoPriceDeps, "usdRate" | "goldUsd">> {
  const [usdRate, goldUsd] = await Promise.all([latestUsdVndRate(dataDir), latestGoldFuturesUsd(dataDir)]);
  return { usdRate, goldUsd };
}
