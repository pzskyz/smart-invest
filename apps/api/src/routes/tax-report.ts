import type { FastifyInstance } from "fastify";
import { sql } from "drizzle-orm";
import { computeTaxReport, type TaxTx } from "@smart-invest/backtest";
import type { Db } from "../db/repo.js";
import { resolveUser } from "../ownership.js";

// B3-N21 — H1 phần 1: GET /api/tax-report?userId=&year= — báo cáo thuế theo
// năm (FIFO + GTGD 0,1% + dividends + fees). Disclaimer bắt buộc: KHÔNG thay
// thế quyết toán thuế chính thức.

export const TAX_DISCLAIMER =
  "Báo cáo tham khảo — KHÔNG thay thế quyết toán thuế chính thức.";

interface TxRow {
  item_id: number;
  item_name: string;
  type: string;
  qty: string | null;
  price: string | null;
  fee: string | null;
  date: Date | string;
}

function toIsoDate(d: Date | string): string {
  if (typeof d === "string") return d.slice(0, 10);
  return d.toISOString().slice(0, 10);
}

export function registerTaxReportRoutes(app: FastifyInstance, db: Db): void {
  app.get("/api/tax-report", async (request, reply) => {
    const query = request.query as { userId?: string; year?: string };
    const owner = resolveUser(request, query.userId);
    if (!owner.ok) return reply.status(owner.status).send({ error: owner.error });
    const userId = owner.userId;
    const yearFilter = query.year ? Number(query.year) : undefined;
    if (query.year && (!Number.isInteger(yearFilter) || yearFilter! < 1900 || yearFilter! > 2200)) {
      return reply.status(400).send({ error: "year không hợp lệ" });
    }

    try {
      const result = await db.execute(sql`
        SELECT ai.id AS item_id, ai.name AS item_name,
               t.type, t.qty, t.price, t.fee, t.date
        FROM transaction t
        JOIN asset_item ai ON ai.id = t.item_id
        JOIN asset_group ag ON ag.id = ai.group_id
        WHERE ag.user_id = ${userId}
        ORDER BY t.date ASC
      `);

      const rows = result.rows as unknown as TxRow[];
      // Group transactions theo item → engine FIFO từng item
      const byItem = new Map<number, { name: string; txs: TaxTx[] }>();
      for (const r of rows) {
        let entry = byItem.get(r.item_id);
        if (!entry) {
          entry = { name: r.item_name, txs: [] };
          byItem.set(r.item_id, entry);
        }
        entry.txs.push({
          type: r.type,
          qty: r.qty,
          price: r.price,
          fee: r.fee,
          date: toIsoDate(r.date),
        });
      }

      // Gộp kết quả theo năm
      interface YearRow {
        year: number;
        sellProceeds: number;
        tax0_1: number;
        dividends: number;
        fees: number;
        realizedPnl: number;
        byItem: Array<{ itemId: number; itemName: string } & Omit<YearRow, "year" | "byItem">>;
      }
      const yearsMap = new Map<number, YearRow>();

      for (const [itemId, { name, txs }] of byItem) {
        const report = computeTaxReport(txs);
        for (const yr of report.years) {
          if (yearFilter && yr.year !== yearFilter) continue;
          let yearRow = yearsMap.get(yr.year);
          if (!yearRow) {
            yearRow = {
              year: yr.year,
              sellProceeds: 0,
              tax0_1: 0,
              dividends: 0,
              fees: 0,
              realizedPnl: 0,
              byItem: [],
            };
            yearsMap.set(yr.year, yearRow);
          }
          yearRow.sellProceeds += yr.sellProceeds;
          yearRow.tax0_1 += yr.tax0_1;
          yearRow.dividends += yr.dividends;
          yearRow.fees += yr.fees;
          yearRow.realizedPnl += yr.realizedPnl;
          yearRow.byItem.push({
            itemId,
            itemName: name,
            sellProceeds: yr.sellProceeds,
            tax0_1: yr.tax0_1,
            dividends: yr.dividends,
            fees: yr.fees,
            realizedPnl: yr.realizedPnl,
          });
        }
      }

      const years = Array.from(yearsMap.values()).sort((a, b) => a.year - b.year);
      return reply.send({ years, disclaimer: TAX_DISCLAIMER });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      request.log.error({ err: msg }, "tax-report failed");
      return reply.status(500).send({ error: msg });
    }
  });
}
