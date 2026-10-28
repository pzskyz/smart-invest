import Fastify, { type FastifyInstance } from "fastify";
import type { HealthResponse } from "@smart-invest/shared";

export function buildApp(): FastifyInstance {
  const app = Fastify({ logger: true });

  app.get("/health", async (): Promise<HealthResponse> => ({ ok: true }));

  return app;
}
