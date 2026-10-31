import type { FastifyInstance } from "fastify";
import { promises as fs } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type {
  Allocation,
  BacktestEvent,
  BacktestModelResult,
  BacktestPeriod,
  BacktestRequest,
  BacktestRunResponse,
  FeePolicy,
  RebalancePolicy,
} from "@smart-invest/shared";
import { BACKTEST_DISCLAIMER } from "@smart-invest/shared";
import {
  loadCsvDir,
  findResearchDataDir,
  runBacktest,
  runBenchmark,
} from "@smart-invest/backtest";
import type { PriceSeries } from "@smart-invest/shared";

// Cache price data để tránh đọc CSV lại mỗi request
let priceDataCache: Map<string, PriceSeries> | null = null;
let priceDataDir: string | null = null;
let eventsCache: BacktestEvent[] | null = null;

/**
 * import.meta.url là file:// URL — chuyển sang path hệ thống trước khi
 * truyền vào findResearchDataDir (resolve() không hiểu file:// scheme,
 * loop đi lên sẽ miss root và fallback về cwd sai).
 */
function routeDir(): string {
  return fileURLToPath(import.meta.url);
}

async function ensurePriceData(): Promise<Map<string, PriceSeries>> {
  if (priceDataCache && priceDataDir) return priceDataCache;

  priceDataDir = await findResearchDataDir(routeDir());
  priceDataCache = await loadCsvDir(priceDataDir);
  return priceDataCache;
}

/**
 * Parse 1 dòng CSV xử lý quoted field ("..." chứa dấu phẩy).
 * Trả về mảng cột đã bỏ quote.
 */
function parseCsvLine(line: string): string[] {
  const cols: string[] = [];
  let cur = "";
  let inQuote = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      inQuote = !inQuote;
      continue;
    }
    if (c === "," && !inQuote) {
      cols.push(cur.trim());
      cur = "";
      continue;
    }
    cur += c;
  }
  cols.push(cur.trim());
  return cols;
}

/**
 * Đọc dataset sự kiện R14 (research/data/events_geopolitical.csv) → BacktestEvent[].
 * Cột: date,event,category,region,impact_hint,source (bỏ region + source ở output).
 * Parser riêng trong route — KHÔNG sửa csv-loader của engine (spec B3-N09b).
 */
async function ensureEvents(): Promise<BacktestEvent[]> {
  if (eventsCache) return eventsCache;

  const dir = priceDataDir ?? (await findResearchDataDir(routeDir()));
  const events: BacktestEvent[] = [];
  try {
    const raw = await fs.readFile(join(dir, "events_geopolitical.csv"), "utf-8");
    const lines = raw.trim().split("\n");
    // Header: date,event,category,region,impact_hint,source
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      const [date, event, category, , impactHint] = cols;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !event || !category) continue;
      events.push({ date, event, category, impactHint: impactHint ?? "" });
    }
  } catch {
    // Không có dataset sự kiện → trả mảng rỗng (AC2: kỳ không có sự kiện → không lỗi)
    eventsCache = [];
    return eventsCache;
  }
  eventsCache = events;
  return events;
}

/** Lọc sự kiện nằm trong [startDate, endDate] — events ngoài kỳ ẩn (AC2) */
function filterEventsByPeriod(
  events: BacktestEvent[],
  period: BacktestPeriod,
): BacktestEvent[] {
  return events
    .filter((e) => e.date >= period.startDate && e.date <= period.endDate)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

const DEFAULT_FEES: FeePolicy = { rate: 0.0015 }; // 0.15%/lượt
const DEFAULT_REBALANCE: RebalancePolicy = { frequency: "quarterly" };

/**
 * Đăng ký route POST /api/backtest/run — chạy backtest cho 1+ mô hình.
 * Body: { models: BacktestRequest[] } — mỗi model có allocations + assetMap + period + benchmark.
 */
export function registerBacktestRoutes(app: FastifyInstance): void {
  app.post("/api/backtest/run", async (request, reply) => {
    const body = request.body as
      | { models: BacktestRequest[] }
      | BacktestRequest
      | BacktestRequest[];

    // Chuẩn hoá: chấp nhận { models: [...] } hoặc [ ... ] hoặc 1 object
    let models: BacktestRequest[];
    if (Array.isArray(body)) {
      models = body;
    } else if (body && "models" in body && Array.isArray(body.models)) {
      models = body.models;
    } else if (body && "allocations" in body) {
      models = [body as BacktestRequest];
    } else {
      return reply.status(400).send({ error: "Thiếu hoặc sai body format" });
    }

    if (models.length === 0) {
      return reply.status(400).send({ error: "Cần ít nhất 1 mô hình" });
    }

    // Validate mỗi model
    for (const m of models) {
      if (!m.allocations || m.allocations.length === 0) {
        return reply.status(400).send({ error: `Mô hình "${m.label ?? "?"}": thiếu allocations` });
      }
      const totalWeight = m.allocations.reduce((s, a) => s + a.weight, 0);
      if (Math.abs(totalWeight - 1.0) > 0.02) {
        return reply
          .status(400)
          .send({ error: `Mô hình "${m.label}": tổng trọng số = ${totalWeight.toFixed(2)}, phải = 1.0` });
      }
      if (!m.period?.startDate || !m.period?.endDate) {
        return reply.status(400).send({ error: `Mô hình "${m.label}": thiếu period` });
      }
      if (!m.benchmarkTicker) {
        return reply.status(400).send({ error: `Mô hình "${m.label}": thiếu benchmarkTicker` });
      }
    }

    try {
      const priceData = await ensurePriceData();
      const results: BacktestModelResult[] = [];

      for (const model of models) {
        const runInput = {
          assetMap: model.assetMap,
          allocations: model.allocations as Allocation[],
          rebalance: model.rebalance ?? DEFAULT_REBALANCE,
          fees: model.fees ?? DEFAULT_FEES,
          period: model.period as BacktestPeriod,
          initialCapital: model.initialCapital ?? 1_000_000,
        };

        const report = runBacktest(runInput, priceData);
        const benchmarkEquity = runBenchmark(
          priceData,
          model.benchmarkTicker,
          model.period as BacktestPeriod,
          model.initialCapital ?? 1_000_000,
        );

        results.push({
          label: model.label,
          cagr: report.cagr,
          volatility: report.volatility,
          maxDrawdown: report.maxDrawdown,
          sharpe: report.sharpe,
          initialCapital: report.initialCapital,
          rebalanceEvents: report.rebalanceEvents,
          equityCurve: report.equityCurve,
          benchmarkEquity,
          period: report.period,
        });
      }

      // Sự kiện R14 trong kỳ backtest (UI gửi cùng period cho mọi model)
      const events = filterEventsByPeriod(await ensureEvents(), models[0].period);

      const response: BacktestRunResponse = {
        models: results,
        disclaimer: BACKTEST_DISCLAIMER,
        benchmarkTicker: models[0].benchmarkTicker,
        events,
      };

      return reply.send(response);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      request.log.error({ err: msg }, "backtest/run failed");
      return reply.status(500).send({ error: msg });
    }
  });
}
