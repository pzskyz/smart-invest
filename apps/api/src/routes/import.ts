/**
 * B3-N30 — I1 (phần 2): API import — POST /api/import/preview + /api/import/commit.
 *
 * preview: parse engine B3-N29 → trả {preview, errors, meta} — KHÔNG ghi DB.
 * commit: parse lại (không tin preview client) → lỗi >50% dòng → 400 KHÔNG ghi
 * nửa vời; hợp lệ → INSERT transaction trong 1 DB transaction (all-or-nothing)
 * cho item khớp name trong groupId (item chưa có → tạo mới theo class
 * securities/crypto/gold mặc định từ symbol hiểu biết — còn lại other).
 * CSV >2MB → 413. Scope userId/groupId: group PHẢI thuộc userId (không ghi chéo).
 */

import type { FastifyInstance } from "fastify";
import { sql } from "drizzle-orm";
import { parseBrokerCsv, SUPPORTED_SOURCES, type BrokerSource } from "@smart-invest/backtest";
import type { PoolClient } from "pg";
import type { Db } from "../db/repo.js";
import { resolveUser } from "../ownership.js";

export const IMPORT_DISCLAIMER =
  "Import chỉ hỗ trợ format phổ biến đã ghi — kiểm tra kết quả trước khi dùng.";

const MAX_CSV_BYTES = 2 * 1024 * 1024; // 2MB

interface ImportBody {
  source?: string;
  csv?: string;
  userId?: string;
  groupId?: number;
}

function validateBody(body: Partial<ImportBody>): { ok: true; source: BrokerSource; csv: string } | { ok: false; error: string; status: number } {
  const { source, csv } = body ?? {};
  if (!source || !SUPPORTED_SOURCES.includes(source as BrokerSource)) {
    return {
      ok: false,
      status: 400,
      error: `source phải là 1 trong: ${SUPPORTED_SOURCES.join(", ")}`,
    };
  }
  if (!csv || typeof csv !== "string") {
    return { ok: false, status: 400, error: "csv bắt buộc (nội dung file)" };
  }
  if (Buffer.byteLength(csv, "utf-8") > MAX_CSV_BYTES) {
    return { ok: false, status: 413, error: "CSV vượt 2MB — tách file trước khi import" };
  }
  return { ok: true, source: source as BrokerSource, csv };
}

export function registerImportRoutes(app: FastifyInstance, db: Db): void {
  // POST /api/import/preview — parse KHÔNG ghi DB
  app.post("/api/import/preview", async (request, reply) => {
    const body = request.body as Partial<ImportBody> | null;
    const v = validateBody(body ?? {});
    if (!v.ok) return reply.status(v.status).send({ error: v.error });

    const result = parseBrokerCsv(v.csv, v.source);
    return reply.send({
      preview: result.transactions,
      errors: result.errors,
      meta: result.meta,
      disclaimer: IMPORT_DISCLAIMER,
    });
  });

  // POST /api/import/commit — parse lại + INSERT all-or-nothing
  app.post("/api/import/commit", async (request, reply) => {
    const body = request.body as Partial<ImportBody> | null;
    // si-P0-idor: userId lấy từ token (gửi kèm khác token → 403), không tin body — kiểm TRƯỚC khi đọc CSV
    const owner = resolveUser(request, body?.userId);
    if (!owner.ok) return reply.status(owner.status).send({ error: owner.error });
    const userId = owner.userId;
    const v = validateBody(body ?? {});
    if (!v.ok) return reply.status(v.status).send({ error: v.error });

    const { groupId } = body ?? {};
    if (!groupId || !Number.isInteger(groupId) || groupId <= 0) {
      return reply.status(400).send({ error: "groupId bắt buộc (số nguyên > 0)" });
    }

    // Scope: group PHẢI thuộc userId (không ghi chéo user)
    const groupCheck = await db.execute(sql`
      SELECT id FROM asset_group WHERE id = ${groupId} AND user_id = ${userId}
    `);
    if ((groupCheck.rows as unknown[]).length === 0) {
      return reply.status(404).send({ error: "groupId không thuộc userId" });
    }

    // Parse lại — KHÔNG tin preview client
    const result = parseBrokerCsv(v.csv, v.source);
    const total = result.meta.okLines + result.meta.errorLines;
    if (total > 0 && result.errors.length > total / 2) {
      return reply.status(400).send({
        error: `Quá 50% dòng lỗi (${result.errors.length}/${total}) — không import nửa vời`,
        errors: result.errors.slice(0, 20),
        meta: result.meta,
      });
    }
    if (result.transactions.length === 0) {
      return reply.status(400).send({
        error: "Không có giao dịch hợp lệ nào để import",
        errors: result.errors.slice(0, 20),
        meta: result.meta,
      });
    }

    try {
      // All-or-nothing: BEGIN … COMMIT — db.$client là pg.Pool (drizzle node-postgres)
      const pool = (db as unknown as { $client: { connect: () => Promise<PoolClient> } }).$client;
      const client = await pool.connect();
      try {
        await client.query("BEGIN");

        let imported = 0;
        // Item cache trong group theo name (symbol) — tạo mới nếu thiếu
        const itemCache = new Map<string, number>();
        const classDefault = new Map<string, number>();

        for (const tx of result.transactions) {
          // Symbol heuristic: token đầu của note sau prefix "SSI: " v.v.
          const symbol = tx.note.replace(/^[A-Z]+:\s*/, "").split(/\s+/)[0] || "IMPORT";
          let itemId = itemCache.get(symbol);
          if (itemId === undefined) {
            const found = await client.query(
              `SELECT id FROM asset_item WHERE group_id = $1 AND name = $2 LIMIT 1`,
              [groupId, symbol],
            );
            if ((found.rows as unknown[]).length > 0) {
              itemId = (found.rows[0] as { id: number }).id;
            } else {
              // class mặc định: securities (CK mass-import) — có thể mở rộng sau
              if (!classDefault.has("securities")) {
                const c = await client.query(`SELECT id FROM asset_class WHERE code = 'securities' LIMIT 1`);
                classDefault.set("securities", (c.rows[0] as { id: number }).id);
              }
              const ins = await client.query(
                `INSERT INTO asset_item (class_id, group_id, name) VALUES ($1, $2, $3) RETURNING id`,
                [classDefault.get("securities"), groupId, symbol],
              );
              itemId = (ins.rows[0] as { id: number }).id;
            }
            itemCache.set(symbol, itemId);
          }

          await client.query(
            `INSERT INTO "transaction" (item_id, type, qty, price, fee, date, note)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [itemId, tx.type, String(tx.qty), String(tx.price), String(tx.fee), tx.date, tx.note],
          );
          imported++;
        }

        await client.query("COMMIT");
        return reply.send({
          imported,
          skipped: result.errors.length,
          errorLines: result.meta.errorLines, // web hiển thị "Lỗi dòng" — trước đây thiếu → ô trống
          errors: result.errors.slice(0, 50),
          meta: result.meta,
          disclaimer: IMPORT_DISCLAIMER,
        });
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      request.log.error({ err: msg }, "import commit failed");
      return reply.status(500).send({ error: msg });
    }
  });
}
