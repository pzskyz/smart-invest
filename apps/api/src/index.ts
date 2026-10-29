import Fastify, { type FastifyInstance } from "fastify";
import type { HealthResponse } from "@smart-invest/shared";
import { registerModuleARoutes } from "./routes/moduleA.js";
import { createDb, type Db } from "./db/repo.js";

export function buildApp(db: Db = createDb().db): FastifyInstance {
  const app = Fastify({ logger: true });

  app.get("/health", async (): Promise<HealthResponse> => ({ ok: true }));

  // TODO(Phase sau): auth + xác định userId từ session. Tạm truyền qua body/query.
  registerModuleARoutes(app, db);

  return app;
}
