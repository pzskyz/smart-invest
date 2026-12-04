/**
 * si-assets-4 (D2) — dựng danh sách "Sản phẩm đầu tư tham khảo" từ dữ liệu CÓ SẴN trong `research/data`.
 *
 * Mỗi sản phẩm: lợi suất bình quân năm (CAGR lịch sử giá đóng cửa, hoặc lãi suất niêm yết bình quân
 * cho tiền gửi), kỳ (từ–đến), nguồn, ngày dữ liệu, biến động năm hoá, sụt giảm tối đa.
 * Không đủ dữ liệu → `avgReturnPct: null` + lý do (KHÔNG bịa số).
 *
 * KHÔNG đưa vào: cổ phiếu Mỹ (S&P 500, Nasdaq, Dow), trái phiếu Mỹ, dầu/đồng — nhà đầu tư cá nhân
 * tại VN không đầu tư trực tiếp được / không thuộc phạm vi plan.
 * Nội dung chỉ là dữ kiện lịch sử — không xếp hạng, không lời khuyên (kiểm bằng test deny-list).
 */
import { promises as fs } from "node:fs";
import { join } from "node:path";
import { savingsRateTable } from "@smart-invest/backtest";
import {
  INVESTMENT_PRODUCTS_DISCLAIMER,
  type InvestmentProduct,
  type InvestmentProductsResponse,
} from "@smart-invest/shared";

export interface PricePoint {
  date: string;
  close: number;
}

/** Chuỗi quá ngắn (dưới mức này) thì không tính CAGR — trả null + lý do. */
export const MIN_SERIES_DAYS = 90;
/** Kỳ dữ liệu dưới mức này (năm) thì ghi chú "kỳ ngắn" trong riskNote. */
export const SHORT_PERIOD_YEARS = 3;

const DAY_MS = 24 * 60 * 60 * 1000;
const YEAR_DAYS = 365.25;

/** Đọc chuỗi giá đóng cửa: chỉ giữ dòng hợp lệ, sắp theo ngày, trùng ngày thì lấy dòng CUỐI. */
export async function readCloseSeries(dataDir: string, file: string): Promise<PricePoint[]> {
  let raw: string;
  try {
    raw = await fs.readFile(join(dataDir, file), "utf-8");
  } catch {
    return [];
  }
  const byDate = new Map<string, number>();
  for (const line of raw.trim().split("\n").slice(1)) {
    const cols = line.split(",");
    const date = cols[0]?.trim();
    const close = Number(cols[2]);
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(close) && close > 0) byDate.set(date, close);
  }
  return [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, close]) => ({ date, close }));
}

/** Nhân hai chuỗi theo ngày chung (vd giá vàng USD × tỷ giá USD/VND → giá vàng VND). */
export function multiplySeries(a: PricePoint[], b: PricePoint[]): PricePoint[] {
  const bByDate = new Map(b.map((p) => [p.date, p.close]));
  return a.filter((p) => bByDate.has(p.date)).map((p) => ({ date: p.date, close: p.close * bByDate.get(p.date)! }));
}

export interface SeriesStats {
  cagrPct: number;
  volatilityPct: number;
  maxDrawdownPct: number;
  from: string;
  to: string;
  observations: number;
}

/** CAGR theo lịch sử + biến động năm hoá + sụt giảm tối đa. Trả null nếu chuỗi quá ngắn. */
export function seriesStats(series: PricePoint[], periodsPerYear: number): SeriesStats | null {
  if (series.length < 2) return null;
  const first = series[0]!;
  const last = series[series.length - 1]!;
  const days = (new Date(last.date).getTime() - new Date(first.date).getTime()) / DAY_MS;
  if (!(days >= MIN_SERIES_DAYS)) return null;

  const cagrPct = (Math.pow(last.close / first.close, YEAR_DAYS / days) - 1) * 100;

  // Độ lệch chuẩn mẫu của lợi suất log ngày, nhân căn(số phiên mỗi năm).
  const rets: number[] = [];
  for (let i = 1; i < series.length; i++) rets.push(Math.log(series[i]!.close / series[i - 1]!.close));
  const mean = rets.reduce((s, r) => s + r, 0) / rets.length;
  const variance = rets.reduce((s, r) => s + (r - mean) ** 2, 0) / (rets.length - 1);
  const volatilityPct = Math.sqrt(variance) * Math.sqrt(periodsPerYear) * 100;

  let peak = series[0]!.close;
  let maxDd = 0;
  for (const p of series) {
    if (p.close > peak) peak = p.close;
    const dd = p.close / peak - 1;
    if (dd < maxDd) maxDd = dd;
  }
  return { cagrPct, volatilityPct, maxDrawdownPct: maxDd * 100, from: first.date, to: last.date, observations: series.length };
}

const round = (n: number, digits = 2) => Math.round(n * 10 ** digits) / 10 ** digits;

type ProductBase = Omit<InvestmentProduct, "avgReturnPct" | "method" | "period" | "asOf" | "volatilityPct" | "maxDrawdownPct" | "nullReason">;

/** Sản phẩm có dữ liệu chuỗi giá: điền số từ `seriesStats`. */
function fromSeries(base: ProductBase, series: PricePoint[], periodsPerYear: number, missingReason: string): InvestmentProduct {
  const st = seriesStats(series, periodsPerYear);
  if (!st) {
    return { ...base, avgReturnPct: null, method: "CAGR lịch sử (giá đóng cửa)", period: null, asOf: null, volatilityPct: null, maxDrawdownPct: null, nullReason: missingReason };
  }
  // Kỳ dưới 3 năm: nói rõ để không ai so sánh thẳng với dòng có kỳ dài hơn (dữ kiện, không đánh giá).
  const years = (new Date(st.to).getTime() - new Date(st.from).getTime()) / (DAY_MS * YEAR_DAYS);
  const shortPeriod = years < SHORT_PERIOD_YEARS ? ` Kỳ dữ liệu ngắn (${round(years, 1)} năm) — không so sánh trực tiếp với dòng có kỳ dài hơn.` : "";
  return {
    ...base,
    riskNote: `${base.riskNote}${shortPeriod}`,
    avgReturnPct: round(st.cagrPct),
    method: "CAGR lịch sử (giá đóng cửa)",
    period: { from: st.from, to: st.to },
    asOf: st.to,
    volatilityPct: round(st.volatilityPct),
    maxDrawdownPct: round(st.maxDrawdownPct),
    nullReason: null,
  };
}

/** Sản phẩm chưa có dữ liệu: KHÔNG bịa số. */
function noData(base: ProductBase, reason: string): InvestmentProduct {
  return { ...base, avgReturnPct: null, method: "CAGR lịch sử (giá đóng cửa)", period: null, asOf: null, volatilityPct: null, maxDrawdownPct: null, nullReason: reason };
}

/** Dựng toàn bộ danh sách sản phẩm từ dữ liệu trong `dataDir`. */
export async function buildInvestmentProducts(dataDir: string, now: Date = new Date()): Promise<InvestmentProductsResponse> {
  const [vnindex, vn30, gold, usdvnd, btc, eth] = await Promise.all(
    ["vnindex.csv", "vn30.csv", "gold_gc.csv", "usdvnd.csv", "btc_usd.csv", "crypto_eth.csv"].map((f) => readCloseSeries(dataDir, f)),
  );
  const goldVnd = multiplySeries(gold, usdvnd);
  const missing = (file: string) => `Chưa có dữ liệu lịch sử trong research/data (${file}).`;

  const savings = savingsRateTable();
  const avg12m = savings.rates.reduce((s, r) => s + r.term12m, 0) / savings.rates.length;

  const products: InvestmentProduct[] = [
    {
      id: "term-deposit-12m",
      assetClassCode: "cash",
      name: "Tiền gửi tiết kiệm kỳ hạn 12 tháng",
      kind: "Tiền gửi tiết kiệm",
      avgReturnPct: round(avg12m),
      method: "Lãi suất niêm yết bình quân (không phải CAGR)",
      period: { from: savings.updatedAt, to: savings.updatedAt },
      source: `${savings.source} — bảng lãi suất ${savings.rates.length} ngân hàng`,
      asOf: savings.updatedAt,
      volatilityPct: null,
      maxDrawdownPct: null,
      riskNote: "Lãi suất cố định theo kỳ hạn; số liệu nhập tay, có thể đã thay đổi — đối chiếu trang ngân hàng chính thức.",
      liquidity: "Rút trước hạn thường chịu lãi suất thấp hơn mức của kỳ hạn.",
      nullReason: null,
      prefill: { assetClassCode: "cash", name: "Tiền gửi tiết kiệm", symbol: null },
    },
    fromSeries(
      {
        id: "gold-world-vnd",
        assetClassCode: "gold",
        name: "Vàng (giá thế giới quy đổi VND)",
        kind: "Vàng miếng / vàng nhẫn",
        source: "research/data/gold_gc.csv (GC=F) × research/data/usdvnd.csv — giá đóng cửa ngày",
        riskNote: "Số theo giá vàng thế giới quy đổi VND — chưa gồm chênh lệch giá vàng trong nước (SJC, DOJI…).",
        liquidity: "Giao dịch tại cửa hàng vàng; chênh lệch giá niêm yết hai chiều theo từng nơi.",
        prefill: { assetClassCode: "gold", name: "Vàng", symbol: null },
      },
      goldVnd,
      252,
      missing("gold_gc.csv + usdvnd.csv"),
    ),
    fromSeries(
      {
        id: "vnindex",
        assetClassCode: "securities",
        name: "VN-Index",
        kind: "Chỉ số cổ phiếu niêm yết",
        source: "research/data/vnindex.csv — giá đóng cửa ngày",
        riskNote: "Chỉ số thị trường (không phải một cổ phiếu cụ thể); biến động theo thị trường chung.",
        liquidity: "Cổ phiếu thành phần giao dịch trong phiên trên sàn.",
        prefill: { assetClassCode: "securities", name: "Cổ phiếu niêm yết", symbol: null },
      },
      vnindex,
      252,
      missing("vnindex.csv"),
    ),
    fromSeries(
      {
        id: "vn30",
        assetClassCode: "securities",
        name: "VN30",
        kind: "Chỉ số cổ phiếu niêm yết",
        source: "research/data/vn30.csv — giá đóng cửa ngày",
        riskNote: "Chỉ số 30 cổ phiếu vốn hoá lớn (không phải một cổ phiếu cụ thể); biến động theo thị trường chung.",
        liquidity: "Cổ phiếu thành phần giao dịch trong phiên trên sàn.",
        prefill: { assetClassCode: "securities", name: "Cổ phiếu vốn hoá lớn", symbol: null },
      },
      vn30,
      252,
      missing("vn30.csv"),
    ),
    noData(
      {
        id: "open-end-fund-etf",
        assetClassCode: "securities",
        name: "Chứng chỉ quỹ mở / ETF",
        kind: "Quỹ đầu tư",
        source: "Chưa có nguồn dữ liệu",
        riskNote: "Lợi suất quỹ phụ thuộc danh mục và phí; chưa có dữ liệu lịch sử để tính.",
        liquidity: "Quỹ mở: theo kỳ giao dịch của quỹ; ETF: giao dịch trong phiên trên sàn.",
        prefill: { assetClassCode: "securities", name: "Chứng chỉ quỹ", symbol: null },
      },
      "Chưa có dữ liệu lịch sử quỹ mở/ETF trong research/data — không tính số thay thế.",
    ),
    noData(
      {
        id: "bond",
        assetClassCode: "securities",
        name: "Trái phiếu",
        kind: "Trái phiếu",
        source: "Chưa có nguồn dữ liệu",
        riskNote: "Lợi suất và rủi ro phụ thuộc tổ chức phát hành và kỳ hạn; chưa có dữ liệu lịch sử để tính.",
        liquidity: "Thường thấp hơn cổ phiếu; phụ thuộc thị trường thứ cấp.",
        prefill: { assetClassCode: "securities", name: "Trái phiếu", symbol: null },
      },
      "Chưa có dữ liệu trái phiếu Việt Nam trong research/data — không tính số thay thế.",
    ),
    fromSeries(
      {
        id: "btc",
        assetClassCode: "crypto",
        name: "Bitcoin (BTC)",
        kind: "Tiền mã hoá",
        source: "research/data/btc_usd.csv — giá đóng cửa ngày (USD)",
        riskNote: "Số theo USD; biến động lịch sử lớn (xem cột biến động và sụt giảm tối đa).",
        liquidity: "Giao dịch 24/7 trên các sàn; thanh khoản thay đổi theo thời điểm.",
        prefill: { assetClassCode: "crypto", name: "Bitcoin", symbol: "BTC" },
      },
      btc,
      365,
      missing("btc_usd.csv"),
    ),
    fromSeries(
      {
        id: "eth",
        assetClassCode: "crypto",
        name: "Ethereum (ETH)",
        kind: "Tiền mã hoá",
        source: "research/data/crypto_eth.csv — giá đóng cửa ngày (USD)",
        riskNote: "Số theo USD; biến động lịch sử lớn (xem cột biến động và sụt giảm tối đa).",
        liquidity: "Giao dịch 24/7 trên các sàn; thanh khoản thay đổi theo thời điểm.",
        prefill: { assetClassCode: "crypto", name: "Ethereum", symbol: "ETH" },
      },
      eth,
      365,
      missing("crypto_eth.csv"),
    ),
    noData(
      {
        id: "real-estate",
        assetClassCode: "real_estate",
        name: "Bất động sản",
        kind: "Bất động sản",
        source: "Chưa có nguồn dữ liệu",
        riskNote: "Giá phụ thuộc vị trí, pháp lý và thời điểm; chưa có dữ liệu lịch sử để tính.",
        liquidity: "Thấp — thường cần thời gian dài để chuyển đổi thành tiền.",
        prefill: { assetClassCode: "real_estate", name: "Bất động sản", symbol: null },
      },
      "Chưa có dữ liệu giá bất động sản trong research/data — không tính số thay thế.",
    ),
  ];

  // Thứ tự hiển thị: theo loại tài sản (đúng thứ tự nhóm định sẵn), trong loại giữ thứ tự khai báo.
  const classOrder = ["cash", "gold", "securities", "crypto", "real_estate"];
  products.sort((a, b) => classOrder.indexOf(a.assetClassCode) - classOrder.indexOf(b.assetClassCode));

  return { products, disclaimer: INVESTMENT_PRODUCTS_DISCLAIMER, generatedAt: now.toISOString() };
}
