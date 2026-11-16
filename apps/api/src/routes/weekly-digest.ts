/**
 * B3-N41 — N6/F3: POST /api/weekly-digest — route MỎNG đọc engine weekly-digest.
 *
 * Dashboard đã fetch sẵn summary/GRI/reminders/savings-best → POST các mảnh
 * này lên đây (KHÔNG query DB — Postgres đang chết do disk 99%; engine PURE)
 * → nhận digest sections để render card "Tổng hợp tuần". KHÔNG gửi email.
 */

import type { FastifyInstance } from "fastify";
import { buildWeeklyDigest, type DigestInput } from "@smart-invest/backtest";

export function registerWeeklyDigestRoutes(app: FastifyInstance): void {
  app.post("/api/weekly-digest", async (request, reply) => {
    const body = (request.body ?? {}) as DigestInput;
    const digest = buildWeeklyDigest({
      portfolioSummary: body.portfolioSummary ?? null,
      griCurrent: body.griCurrent ?? null,
      reminders: Array.isArray(body.reminders) ? body.reminders : null,
      savingsBest: body.savingsBest ?? null,
    });
    return reply.send(digest);
  });
}
