import type { FastifyInstance } from "fastify";
import type {
  Allocation,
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

async function ensurePriceData(): Promise<Map<string, PriceSeries>> {
  if (priceDataCache && priceDataDir) return priceDataCache;

  priceDataDir = await findResearchDataDir(import.meta.url);
  priceDataCache = await loadCsvDir(priceDataDir);
  return priceDataCache;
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

      const response: BacktestRunResponse = {
        models: results,
        disclaimer: BACKTEST_DISCLAIMER,
        benchmarkTicker: models[0].benchmarkTicker,
      };

      return reply.send(response);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      request.log.error({ err: msg }, "backtest/run failed");
      return reply.status(500).send({ error: msg });
    }
  });
}
