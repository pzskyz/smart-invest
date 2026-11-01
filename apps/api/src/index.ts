import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import type { HealthResponse } from "@smart-invest/shared";
import { registerModuleARoutes } from "./routes/moduleA.js";
import { registerBacktestRoutes } from "./routes/backtest.js";
import { registerGoalPlanRoutes } from "./routes/goal-plan.js";
import { registerGriRoutes } from "./routes/gri.js";
import { createDb, type Db } from "./db/repo.js";

export function buildApp(db: Db = createDb().db): FastifyInstance {
  const app = Fastify({ logger: true });

  app.register(cors, { origin: true, methods: ["GET", "HEAD", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"] });

  app.get("/health", async (): Promise<HealthResponse> => ({ ok: true }));

  // TODO(Phase sau): auth + xác định userId từ session. Tạm truyền qua body/query.
  registerModuleARoutes(app, db);

  // B3-N09: Model Lab — backtest API (gọi engine @smart-invest/backtest)
  registerBacktestRoutes(app);

  // B3-N10: Goal Planner — Monte Carlo goal planning API (R13)
  registerGoalPlanRoutes(app);

  // B3-N12: GRI hằng ngày — GET /api/gri/current (CONTRACT B2-N14 phụ thuộc)
  registerGriRoutes(app);

  return app;
}
