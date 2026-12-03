import type {
  Allocation,
  BacktestInput,
  BacktestReport,
  EquityPoint,
  PriceSeries,
  RebalancePolicy,
} from "@smart-invest/shared";

// ── Helpers ────────────────────────────────────────────────

const TRADING_DAYS_PER_YEAR = 252;
/** Biến động năm hoá dưới ngưỡng này → Sharpe không áp dụng (null). */
export const SHARPE_MIN_VOLATILITY = 1e-9;
const RISK_FREE_RATE = 0.03; // 3%/năm — lãi suất phi rủi ro VN (SBV ~3% apt + tiết kiệm)

interface AssetData {
  assetClass: string;
  ticker: string;
  /** Map date → close price */
  prices: Map<string, number>;
  /** Sorted dates for this asset */
  dates: string[];
}

// ── Engine ──────────────────────────────────────────────────

/**
 * Chạy backtest phân bổ tài sản trên dữ liệu lịch sử.
 *
 * KẾT QUẢ KHÔNG LOOKAHEAD: mọi quyết định tại ngày t chỉ dùng giá đóng của t
 * (rebalance) hoặc giá ≤ t. Giá trị danh mục tại t tính từ giá đóng t × shares
 * đã nắm giữ từ lượt rebalance trước đó (t-1 hoặc gần hơn).
 */
export function runBacktest(
  input: BacktestInput,
  priceData: Map<string, PriceSeries>,
): BacktestReport {
  const { assetMap, allocations, rebalance, fees, period, initialCapital } = input;

  // 1. Xây asset data cho mỗi allocation
  const assets: AssetData[] = [];
  for (const alloc of allocations) {
    const ticker = assetMap[alloc.assetClass];
    if (!ticker) throw new Error(`Không tìm thấy ticker cho assetClass "${alloc.assetClass}"`);
    const series = priceData.get(ticker);
    if (!series) throw new Error(`Không có PriceSeries cho ticker "${ticker}"`);

    const prices = new Map<string, number>();
    for (const row of series.rows) {
      prices.set(row.date, row.close);
    }
    assets.push({
      assetClass: alloc.assetClass,
      ticker,
      prices,
      dates: series.rows.map((r) => r.date),
    });
  }

  // 2. Lấy tập hợp tất cả dates giao dịch trong period (intersection có thứ tự)
  const allDates = getAllTradingDates(assets, period);

  if (allDates.length < 2) {
    throw new Error("Không đủ dữ liệu: cần ≥2 ngày giao dịch trong period");
  }

  // 3. Khởi tạo: chia vốn theo allocation, mua shares tại ngày đầu
  const startDate = allDates[0];
  const holdings: Record<string, number> = {}; // assetClass → shares
  let lastRebalanceDate = startDate;
  for (const alloc of allocations) {
    const asset = assets.find((a) => a.assetClass === alloc.assetClass)!;
    const price = asset.prices.get(startDate);
    if (price == null || price <= 0) throw new Error(`Không có giá hợp lệ cho ${alloc.assetClass} tại ${startDate}`);
    const capital = initialCapital * alloc.weight;
    holdings[alloc.assetClass] = capital / price;
  }

  // 4. Walk through từng ngày
  const equityCurve: EquityPoint[] = [];
  let rebalanceEvents = 0;

  for (let i = 0; i < allDates.length; i++) {
    const date = allDates[i];

    // Tính giá trị danh mục tại date (dùng giá đóng cửa date)
    let portfolioValue = 0;
    const currentValues: Record<string, number> = {};
    for (const asset of assets) {
      const price = asset.prices.get(date);
      if (price == null) {
        // Nếu asset không có giá tại date này, dùng giá gần nhất trước đó
        const prevPrice = getMostRecentPrice(asset, allDates, i);
        if (prevPrice == null) continue;
        const val = holdings[asset.assetClass] * prevPrice;
        currentValues[asset.assetClass] = val;
        portfolioValue += val;
      } else {
        const val = holdings[asset.assetClass] * price;
        currentValues[asset.assetClass] = val;
        portfolioValue += val;
      }
    }

    // Kiểm tra có cần rebalance không (chỉ từ i > 0, KHÔNG dùng giá tương lai)
    if (i > 0 && shouldRebalance(rebalance, lastRebalanceDate, date, allocations, currentValues, portfolioValue)) {
      // Rebalance: bán/mua theo target weights — dùng giá tại date
      const feeAmount = portfolioValue * fees.rate;
      const netValue = portfolioValue - feeAmount;

      for (const alloc of allocations) {
        const asset = assets.find((a) => a.assetClass === alloc.assetClass)!;
        const price = asset.prices.get(date) ?? getMostRecentPrice(asset, allDates, i);
        if (price == null || price <= 0) continue;
        const targetValue = netValue * alloc.weight;
        holdings[alloc.assetClass] = targetValue / price;
      }
      equityCurve.push({ date, value: netValue });
      lastRebalanceDate = date;
      rebalanceEvents++;
    } else {
      equityCurve.push({ date, value: portfolioValue });
    }
  }

  // 5. Tính metrics
  const report = computeMetrics(
    equityCurve,
    period,
    initialCapital,
    rebalanceEvents,
  );

  return report;
}

// ── Rebalance logic ─────────────────────────────────────────

function shouldRebalance(
  policy: RebalancePolicy,
  lastRebalance: string,
  currentDate: string,
  allocations: Allocation[],
  currentValues: Record<string, number>,
  portfolioValue: number,
): boolean {
  switch (policy.frequency) {
    case "none":
      return false;

    case "monthly": {
      const lastMonth = lastRebalance.substring(0, 7);
      const currentMonth = currentDate.substring(0, 7);
      return currentMonth !== lastMonth;
    }

    case "quarterly": {
      const lastQ = getQuarter(lastRebalance);
      const currentQ = getQuarter(currentDate);
      const lastYear = lastRebalance.substring(0, 4);
      const currentYear = currentDate.substring(0, 4);
      return currentYear + currentQ !== lastYear + lastQ;
    }

    case "annual": {
      return currentDate.substring(0, 4) !== lastRebalance.substring(0, 4);
    }

    case "threshold": {
      const threshold = policy.threshold ?? 0.05; // 5% mặc định
      for (const alloc of allocations) {
        const currentWeight = currentValues[alloc.assetClass] / portfolioValue;
        if (Math.abs(currentWeight - alloc.weight) > threshold) {
          return true;
        }
      }
      return false;
    }

    default:
      return false;
  }
}

function getQuarter(date: string): string {
  const month = Number(date.substring(5, 7));
  return Math.ceil(month / 3).toString();
}

// ── Price helpers ───────────────────────────────────────────

function getMostRecentPrice(
  asset: AssetData,
  allDates: string[],
  currentIndex: number,
): number | null {
  for (let j = currentIndex; j >= 0; j--) {
    const price = asset.prices.get(allDates[j]);
    if (price != null) return price;
  }
  return null;
}

function getAllTradingDates(assets: AssetData[], period: { startDate: string; endDate: string }): string[] {
  // Lấy union tất cả dates, rồi filter theo period
  const dateSet = new Set<string>();
  for (const asset of assets) {
    for (const d of asset.dates) {
      if (d >= period.startDate && d <= period.endDate) {
        dateSet.add(d);
      }
    }
  }
  return Array.from(dateSet).sort();
}

// ── Metrics ─────────────────────────────────────────────────

function computeMetrics(
  equityCurve: EquityPoint[],
  period: { startDate: string; endDate: string },
  initialCapital: number,
  rebalanceEvents: number,
): BacktestReport {
  if (equityCurve.length < 2) {
    throw new Error("Equity curve quá ngắn để tính metrics");
  }

  const finalValue = equityCurve[equityCurve.length - 1].value;

  // -- CAGR
  const daysInPeriod = countDays(period.startDate, period.endDate);
  const yearsInPeriod = daysInPeriod / 365.25;
  const cagr = yearsInPeriod > 0
    ? Math.pow(finalValue / initialCapital, 1 / yearsInPeriod) - 1
    : 0;

  // -- Daily returns
  const dailyReturns: number[] = [];
  for (let i = 1; i < equityCurve.length; i++) {
    const prev = equityCurve[i - 1].value;
    const curr = equityCurve[i].value;
    if (prev > 0) {
      dailyReturns.push((curr - prev) / prev);
    }
  }

  // -- Volatility (annualized)
  const meanDaily = mean(dailyReturns);
  const variance = dailyReturns.length > 1
    ? dailyReturns.reduce((acc, r) => acc + (r - meanDaily) ** 2, 0) / (dailyReturns.length - 1)
    : 0;
  const dailyStdDev = Math.sqrt(variance);
  const volatility = dailyStdDev * Math.sqrt(TRADING_DAYS_PER_YEAR);

  // -- Max Drawdown
  let maxDrawdown = 0;
  let peak = equityCurve[0].value;
  for (const point of equityCurve) {
    if (point.value > peak) peak = point.value;
    const dd = (peak - point.value) / peak;
    if (dd > maxDrawdown) maxDrawdown = dd;
  }

  // -- Sharpe ratio (annualized)
  const excessReturns = dailyReturns.map((r) => r - RISK_FREE_RATE / TRADING_DAYS_PER_YEAR);
  const meanExcess = mean(excessReturns);
  const excessVariance = excessReturns.length > 1
    ? excessReturns.reduce((acc, r) => acc + (r - meanExcess) ** 2, 0) / (excessReturns.length - 1)
    : 0;
  const excessStdDev = Math.sqrt(excessVariance);
  // Biến động ≈ 0 (vd chuỗi tiền gửi lãi cố định): chia cho std ~1e-15 cho ra Sharpe
  // khổng lồ vô nghĩa → null (không áp dụng), KHÔNG phải 0 hay số lớn.
  const sharpe =
    volatility >= SHARPE_MIN_VOLATILITY && excessStdDev > 0
      ? (meanExcess / excessStdDev) * Math.sqrt(TRADING_DAYS_PER_YEAR)
      : null;

  return {
    cagr,
    volatility,
    maxDrawdown,
    sharpe,
    equityCurve,
    period,
    initialCapital,
    rebalanceEvents,
  };
}

// ── Benchmark ───────────────────────────────────────────────

/**
 * Tính benchmark 60/40: 60% VN30-proxy (hoặc asset chỉ định), 40% другое.
 * Trả về equity curve riêng để so sánh.
 */
export function runBenchmark(
  priceData: Map<string, PriceSeries>,
  benchmarkTicker: string,
  period: { startDate: string; endDate: string },
  initialCapital: number,
): EquityPoint[] {
  const series = priceData.get(benchmarkTicker);
  if (!series) throw new Error(`Không có data benchmark "${benchmarkTicker}"`);

  const rows = series.rows.filter(
    (r) => r.date >= period.startDate && r.date <= period.endDate,
  );

  if (rows.length < 2) throw new Error("Benchmark data không đủ");

  const startPrice = rows[0].close;
  const equityCurve: EquityPoint[] = [];

  for (const row of rows) {
    const value = initialCapital * (row.close / startPrice);
    equityCurve.push({ date: row.date, value });
  }

  return equityCurve;
}

// ── Walk-forward ────────────────────────────────────────────

export interface WalkForwardResult {
  windows: BacktestReport[];
}

/**
 * Walk-forward: chạy backtest trên cửa sổ chồng trượt.
 * Mỗi cửa sổ có length (số ngày), step (khoảng cách giữa 2 cửa sổ liên tiếp).
 *
 * Ví dụ: length=252 (1 năm), step=126 (nửa năm chồng) → cửa sổ长度 năm,
 * bước nửa năm chồng lượt.
 */
export function runWalkForward(
  input: BacktestInput,
  priceData: Map<string, PriceSeries>,
  windowLengthDays: number,
  stepDays: number,
): WalkForwardResult {
  const { period } = input;
  const allDates = getAllTradingDatesSorted(priceData, period);

  if (allDates.length < windowLengthDays) {
    throw new Error(
      `Không đủ ngày (${allDates.length}) cho cửa sổ ${windowLengthDays} ngày`,
    );
  }

  const windows: BacktestReport[] = [];
  for (let start = 0; start + windowLengthDays <= allDates.length; start += stepDays) {
    const windowStart = start;
    const windowEnd = Math.min(start + windowLengthDays - 1, allDates.length - 1);
    const subPeriod = {
      startDate: allDates[windowStart],
      endDate: allDates[windowEnd],
    };
    const subInput: BacktestInput = {
      ...input,
      period: subPeriod,
    };
    const report = runBacktest(subInput, priceData);
    windows.push(report);
  }

  return { windows };
}

function getAllTradingDatesSorted(
  priceData: Map<string, PriceSeries>,
  period: { startDate: string; endDate: string },
): string[] {
  const dateSet = new Set<string>();
  for (const series of priceData.values()) {
    for (const row of series.rows) {
      if (row.date >= period.startDate && row.date <= period.endDate) {
        dateSet.add(row.date);
      }
    }
  }
  return Array.from(dateSet).sort();
}

// ── Math helpers ────────────────────────────────────────────

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function countDays(start: string, end: string): number {
  const startTime = new Date(start + "T00:00:00Z").getTime();
  const endTime = new Date(end + "T00:00:00Z").getTime();
  return Math.max(1, Math.round((endTime - startTime) / (1000 * 60 * 60 * 24)));
}
