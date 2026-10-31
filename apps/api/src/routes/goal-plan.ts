import type { FastifyInstance } from "fastify";
import type {
  Allocation,
  GoalInput,
  GoalResult,
  PriceSeries,
} from "@smart-invest/shared";
import { loadCsvDir, findResearchDataDir, runGoalPlan } from "@smart-invest/backtest";
import { fileURLToPath } from "node:url";

// Cache price data — cùng pattern với route backtest
let priceDataCache: Map<string, PriceSeries> | null = null;

/**
 * import.meta.url là file:// URL — chuyển sang path hệ thống trước khi
 * truyền vào findResearchDataDir (file:// URL làm loop đi lên miss root).
 */
async function ensurePriceData(): Promise<Map<string, PriceSeries>> {
  if (priceDataCache) return priceDataCache;
  const dir = await findResearchDataDir(fileURLToPath(import.meta.url));
  priceDataCache = await loadCsvDir(dir);
  return priceDataCache;
}

/** Dải phân bổ mặc định: chia đều theo candidateAssetClasses */
function defaultAllocations(goal: GoalInput): Allocation[] {
  const classes = goal.candidateAssetClasses;
  if (classes.length === 0) return [];
  const weight = Math.round((1 / classes.length) * 100) / 100;
  const allocs: Allocation[] = classes.map((assetClass) => ({ assetClass, weight }));
  // Bù phần lẻ vào class đầu để tổng đúng 1.0
  const total = allocs.reduce((s, a) => s + a.weight, 0);
  allocs[0].weight = Math.round((allocs[0].weight + (1 - total)) * 100) / 100;
  return allocs;
}

/**
 * Đăng ký route POST /api/goal-plan/run — Monte Carlo goal planning (B3-N10, R13).
 * Body: { goal: GoalInput, allocations?: Allocation[] } — thiếu allocations thì
 * dùng equal split theo candidateAssetClasses; engine tự grid search đảo ngược
 * nếu avgMaxDrawdown vượt tolerance.
 */
export function registerGoalPlanRoutes(app: FastifyInstance): void {
  app.post("/api/goal-plan/run", async (request, reply) => {
    const body = request.body as
      | { goal: GoalInput; allocations?: Allocation[]; seed?: number }
      | null;

    const goal = body?.goal;
    if (!goal) {
      return reply.status(400).send({ error: "Thiếu goal trong body" });
    }

    // Validate
    if (goal.targetType !== "amount" && goal.targetType !== "return") {
      return reply.status(400).send({ error: "targetType phải là 'amount' hoặc 'return'" });
    }
    if (!Number.isFinite(goal.targetValue) || goal.targetValue <= 0) {
      return reply.status(400).send({ error: "targetValue phải là số dương" });
    }
    if (
      !Number.isFinite(goal.horizonYears) ||
      goal.horizonYears <= 0 ||
      goal.horizonYears > 50
    ) {
      return reply.status(400).send({ error: "horizonYears phải trong (0, 50]" });
    }
    if (
      !Number.isFinite(goal.maxDrawdownTolerance) ||
      goal.maxDrawdownTolerance <= 0 ||
      goal.maxDrawdownTolerance >= 1
    ) {
      return reply.status(400).send({ error: "maxDrawdownTolerance phải trong (0, 1)" });
    }
    if (!Number.isFinite(goal.initialCapital) || goal.initialCapital <= 0) {
      return reply.status(400).send({ error: "initialCapital phải là số dương" });
    }
    if (
      goal.monthlyContribution !== undefined &&
      (!Number.isFinite(goal.monthlyContribution) || goal.monthlyContribution < 0)
    ) {
      return reply.status(400).send({ error: "monthlyContribution phải ≥ 0" });
    }
    if (!goal.candidateAssetClasses || goal.candidateAssetClasses.length < 2) {
      return reply
        .status(400)
        .send({ error: "candidateAssetClasses cần ≥2 asset class (grid search 2–3 class)" });
    }
    if (!goal.assetMap || typeof goal.assetMap !== "object" || Object.keys(goal.assetMap).length === 0) {
      return reply.status(400).send({
        error: "thiếu assetMap — map assetClass → ticker (vd {securities: 'VNINDEX', gold: 'GC=F'})",
      });
    }
    // B3-N11: currentGri optional (0–100) — undefined = không áp GRI
    if (
      goal.currentGri !== undefined &&
      (!Number.isFinite(goal.currentGri) || goal.currentGri < 0 || goal.currentGri > 100)
    ) {
      return reply.status(400).send({ error: "currentGri phải trong [0, 100]" });
    }

    const allocations =
      body.allocations && body.allocations.length > 0
        ? body.allocations
        : defaultAllocations(goal);

    try {
      const priceData = await ensurePriceData();
      // seed optional — chỉ để tái lập (smoke curl so sánh 2 case cùng seed)
      const seed = body.seed;
      const result: GoalResult = runGoalPlan(
        goal,
        priceData,
        allocations,
        undefined,
        seed,
      );
      return reply.send(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      request.log.error({ err: msg }, "goal-plan/run failed");
      return reply.status(500).send({ error: msg });
    }
  });
}
