/**
 * B3-N40 — N7 phần 2: GET /api/life-stage?userId=&age=&dependents=
 *
 * Gọi engine suggestLifeStageGoals (B3-N39 đã gộp — LIFE_STAGES 8 mốc VN +
 * goals chỉ MỤC TIÊU TÀI CHÍNH, deny-list KHÔNG khuyến nghị sản phẩm đầu tư).
 * age do user nhập (UI input tuổi); dependents optional (0-20, default 0).
 *
 * userId chỉ để chốt scope (auth middleware bảo vệ /api; format phải uuid) —
 * engine không đọc DB. KHÔNG khuyến nghị sản phẩm — disclaimer từ engine.
 */

import type { FastifyInstance } from "fastify";
import { suggestLifeStageGoals } from "@smart-invest/backtest";

export function registerLifeStageRoutes(app: FastifyInstance): void {
  app.get("/api/life-stage", async (request, reply) => {
    const query = request.query as { userId?: string; age?: string; dependents?: string };
    const userId = query.userId;
    if (!userId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
      return reply.status(400).send({ error: "userId bắt buộc (uuid hợp lệ)" });
    }

    const age = Number(query.age);
    if (!Number.isInteger(age) || age < 0 || age > 120) {
      return reply.status(400).send({ error: "age bắt buộc (số nguyên 0-120)" });
    }

    let dependents = 0;
    if (query.dependents !== undefined && query.dependents !== "") {
      dependents = Number(query.dependents);
      if (!Number.isInteger(dependents) || dependents < 0 || dependents > 20) {
        return reply.status(400).send({ error: "dependents phải là số nguyên 0-20" });
      }
    }

    // Engine throw riêng cho age sai — đã validate trước nên ở đây chỉ catch
    // lỗi bất ngờ
    try {
      const suggestions = suggestLifeStageGoals(age, dependents);
      return reply.send(suggestions);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      request.log.error({ err: msg }, "life-stage failed");
      return reply.status(500).send({ error: msg });
    }
  });
}
