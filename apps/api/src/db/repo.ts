import { desc, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { PRESET_ASSET_GROUPS } from "@smart-invest/shared";
import { snapshotKeyFor } from "../snapshot-key.js";
import {
  assetClass,
  assetGroup,
  assetItem,
  investorProfile,
  investorProfileHistory,
  priceSnapshot,
  transaction,
  type AssetGroup,
  type AssetItem,
  type AssetClass,
  type InvestorProfileRow,
  type PriceSnapshot,
  type Transaction,
} from "./schema.js";

// Container dev si-postgres (slot ĐƯỢC — MACHINE-SLOTS 2026-10-29 04:55):
// Postgres 16-alpine, cổng 5533, password local, KHÔNG phải mật khẩu thật.
export const DEFAULT_DATABASE_URL =
  "postgresql://si:si_local_dev@127.0.0.1:5533/si_dev";

export function createDb(url = process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL) {
  const pool = new Pool({ connectionString: url });
  return { pool, db: drizzle(pool) };
}

export type Db = ReturnType<typeof createDb>["db"];

export type TransactionType =
  | "buy"
  | "sell"
  | "deposit"
  | "withdraw"
  | "interest"
  | "dividend"
  | "rental_income"
  | "revaluation"
  | "fee"
  | "other"
  | "escrow";

export function listAssetClasses(db: Db): Promise<AssetClass[]> {
  return db.select().from(assetClass).orderBy(assetClass.sortOrder);
}

export async function getAssetClassByCode(
  db: Db,
  code: string,
): Promise<AssetClass | null> {
  const [row] = await db
    .select()
    .from(assetClass)
    .where(eq(assetClass.code, code))
    .limit(1);
  return row ?? null;
}

export async function createAssetGroup(
  db: Db,
  input: { userId: string; name: string },
): Promise<AssetGroup> {
  const [row] = await db.insert(assetGroup).values(input).returning();
  return row;
}

/** Thứ tự hiển thị nhóm: nhóm định sẵn theo PRESET_ASSET_GROUPS, "Nhóm cũ" (class_code NULL) cuối cùng. */
const PRESET_ORDER = new Map(PRESET_ASSET_GROUPS.map((p, i) => [p.classCode, i]));
const LEGACY_RANK = PRESET_ASSET_GROUPS.length;

export async function listAssetGroups(db: Db, userId: string): Promise<AssetGroup[]> {
  const rows = await db
    .select()
    .from(assetGroup)
    .where(eq(assetGroup.userId, userId))
    .orderBy(assetGroup.createdAt);
  // sort ổn định: trong cùng hạng vẫn giữ thứ tự createdAt (nhóm cũ theo đúng thứ tự cũ).
  const rank = (g: AssetGroup) => (g.classCode ? PRESET_ORDER.get(g.classCode) ?? LEGACY_RANK : LEGACY_RANK);
  return rows.sort((a, b) => rank(a) - rank(b));
}

/**
 * si-assets-1 (D1) — tạo IDEMPOTENT bộ nhóm định sẵn cho 1 user.
 *
 * - Nhóm theo loại (class_code) đã có → bỏ qua.
 * - Nhóm cũ trùng TÊN với một nhóm định sẵn (vd user từng tự tạo "Vàng") → được
 *   nhận làm nhóm của loại đó (không tạo bản sao, không mất dữ liệu).
 * - Còn thiếu → tạo mới. Mọi xung đột unique khác → bỏ qua (không ném lỗi).
 *
 * KHÔNG xoá và KHÔNG đổi tên nhóm cũ.
 */
export async function ensurePresetAssetGroups(db: Db, userId: string): Promise<AssetGroup[]> {
  await db.transaction(async (tx) => {
    const existing = await tx.select().from(assetGroup).where(eq(assetGroup.userId, userId));
    const byClass = new Set(existing.map((g) => g.classCode).filter((c): c is string => c !== null));
    const byName = new Map(existing.map((g) => [g.name, g]));
    for (const preset of PRESET_ASSET_GROUPS) {
      if (byClass.has(preset.classCode)) continue;
      const adopt = byName.get(preset.name);
      if (adopt && adopt.classCode === null) {
        await tx.update(assetGroup).set({ classCode: preset.classCode }).where(eq(assetGroup.id, adopt.id));
        continue;
      }
      await tx
        .insert(assetGroup)
        .values({ userId, name: preset.name, classCode: preset.classCode })
        .onConflictDoNothing();
    }
  });
  return listAssetGroups(db, userId);
}

export async function createAssetItem(
  db: Db,
  input: {
    classId: number;
    groupId: number;
    name: string;
    currency?: string;
    unit?: string;
    valuationMode?: "auto" | "manual" | "cashflow";
    meta?: Record<string, unknown>;
  },
): Promise<AssetItem> {
  const [row] = await db
    .insert(assetItem)
    .values({
      classId: input.classId,
      groupId: input.groupId,
      name: input.name,
      currency: input.currency ?? "VND",
      unit: input.unit,
      valuationMode: input.valuationMode ?? "manual",
      meta: input.meta,
    })
    .returning();
  return row;
}

export async function getAssetItem(db: Db, id: number): Promise<AssetItem | null> {
  const [row] = await db.select().from(assetItem).where(eq(assetItem.id, id)).limit(1);
  return row ?? null;
}

export function listAssetItems(db: Db, groupId?: number): Promise<AssetItem[]> {
  const base = db.select().from(assetItem);
  const query = groupId === undefined ? base : base.where(eq(assetItem.groupId, groupId));
  return query.orderBy(assetItem.id);
}

// Item mở rộng cho Dashboard / trang Tài sản: kèm group name, asset class name/code, và giá
// snapshot gần nhất (B2-N07). si-assets-3 (D3): khoá snapshot theo loại (mã, hoặc GOLD_<tiền tệ>_<đơn vị>
// cho vàng) + kèm NGUỒN và THỜI ĐIỂM của giá để hiển thị.
export type AssetItemWithMeta = AssetItem & {
  groupName: string;
  assetClassCode: string;
  assetClassName: string;
  latestPrice: string | null;
  latestPriceSource: string | null;
  latestPriceAt: string | null;
};

type ItemRow = { item: AssetItem; groupName: string; assetClassCode: string; assetClassName: string };

const keyOf = (r: ItemRow) =>
  snapshotKeyFor({
    symbol: typeof r.item.meta?.symbol === "string" ? r.item.meta.symbol : null,
    classCode: r.assetClassCode,
    currency: r.item.currency,
    unit: r.item.unit,
  });

/** Gắn giá snapshot gần nhất (theo khoá của từng loại) vào danh sách item. */
async function withLatestSnapshots(db: Db, rows: ItemRow[]): Promise<AssetItemWithMeta[]> {
  const keys = [...new Set(rows.map(keyOf).filter((k): k is string => k !== null))];
  const snaps = new Map<string, { price: string; ts: Date; source: string }>();
  if (keys.length > 0) {
    const res = await db.execute(sql`
      SELECT DISTINCT ON (symbol) symbol, price, ts, source
      FROM price_snapshot
      WHERE symbol IN (${sql.join(keys.map((k) => sql`${k}`), sql`, `)})
      ORDER BY symbol, ts DESC
    `);
    for (const r of res.rows as unknown as Array<{ symbol: string; price: string; ts: string | Date; source: string }>) {
      snaps.set(r.symbol, { price: r.price, ts: new Date(r.ts), source: r.source });
    }
  }
  return rows.map((r) => {
    const key = keyOf(r);
    const snap = key ? snaps.get(key) : undefined;
    return {
      ...r.item,
      groupName: r.groupName,
      assetClassCode: r.assetClassCode,
      assetClassName: r.assetClassName,
      latestPrice: snap?.price ?? null,
      latestPriceSource: snap?.source ?? null,
      latestPriceAt: snap?.ts.toISOString() ?? null,
    };
  });
}

const ITEM_WITH_META_COLUMNS = {
  item: assetItem,
  groupName: assetGroup.name,
  assetClassCode: assetClass.code,
  assetClassName: assetClass.name,
};

/** Lấy tất cả asset items theo user (thuộc mọi group của user), kèm group + class + giá snapshot gần nhất. */
export async function listAssetItemsByUser(db: Db, userId: string): Promise<AssetItemWithMeta[]> {
  const rows = await db
    .select(ITEM_WITH_META_COLUMNS)
    .from(assetItem)
    .innerJoin(assetGroup, eq(assetItem.groupId, assetGroup.id))
    .innerJoin(assetClass, eq(assetItem.classId, assetClass.id))
    .where(eq(assetGroup.userId, userId))
    .orderBy(assetItem.id);
  return withLatestSnapshots(db, rows);
}

/** Lấy items theo group, cũng kèm group + class + giá snapshot gần nhất. */
export async function listAssetItemsByGroup(db: Db, groupId: number): Promise<AssetItemWithMeta[]> {
  const rows = await db
    .select(ITEM_WITH_META_COLUMNS)
    .from(assetItem)
    .innerJoin(assetGroup, eq(assetItem.groupId, assetGroup.id))
    .innerJoin(assetClass, eq(assetItem.classId, assetClass.id))
    .where(eq(assetItem.groupId, groupId))
    .orderBy(assetItem.id);
  return withLatestSnapshots(db, rows);
}

export async function updateAssetItem(
  db: Db,
  id: number,
  patch: Partial<Pick<AssetItem, "name" | "currency" | "unit" | "valuationMode" | "meta">>,
): Promise<AssetItem | null> {
  const [row] = await db.update(assetItem).set(patch).where(eq(assetItem.id, id)).returning();
  return row ?? null;
}

export async function deleteAssetItem(db: Db, id: number): Promise<AssetItem | null> {
  const [row] = await db.delete(assetItem).where(eq(assetItem.id, id)).returning();
  return row ?? null;
}

export async function deleteAssetGroup(db: Db, id: number): Promise<AssetGroup | null> {
  const [row] = await db.delete(assetGroup).where(eq(assetGroup.id, id)).returning();
  return row ?? null;
}

export async function createTransaction(
  db: Db,
  input: {
    itemId: number;
    type: TransactionType;
    qty?: string;
    price?: string;
    fee?: string;
    date: Date;
    note?: string;
  },
): Promise<Transaction> {
  const [row] = await db
    .insert(transaction)
    .values({
      itemId: input.itemId,
      type: input.type,
      qty: input.qty,
      price: input.price,
      fee: input.fee ?? "0",
      date: input.date,
      note: input.note,
    })
    .returning();
  return row;
}

export function listTransactions(db: Db, itemId: number): Promise<Transaction[]> {
  return db
    .select()
    .from(transaction)
    .where(eq(transaction.itemId, itemId))
    .orderBy(transaction.date);
}

export async function updateTransaction(
  db: Db,
  id: number,
  patch: Partial<Pick<Transaction, "type" | "qty" | "price" | "fee" | "date" | "note">>,
): Promise<Transaction | null> {
  const [row] = await db.update(transaction).set(patch).where(eq(transaction.id, id)).returning();
  return row ?? null;
}

export async function deleteTransaction(db: Db, id: number): Promise<Transaction | null> {
  const [row] = await db.delete(transaction).where(eq(transaction.id, id)).returning();
  return row ?? null;
}

export async function insertPriceSnapshot(
  db: Db,
  input: { symbol: string; ts: Date; price: string; source: string },
): Promise<PriceSnapshot> {
  const [row] = await db.insert(priceSnapshot).values(input).returning();
  return row;
}

export function listPriceSnapshots(db: Db, symbol: string): Promise<PriceSnapshot[]> {
  return db
    .select()
    .from(priceSnapshot)
    .where(eq(priceSnapshot.symbol, symbol))
    .orderBy(desc(priceSnapshot.ts));
}

// ── J5a — hồ sơ nhà đầu tư (scope theo userId; history ghi cùng transaction) ──

export async function getInvestorProfile(db: Db, userId: string): Promise<InvestorProfileRow | null> {
  const [row] = await db.select().from(investorProfile).where(eq(investorProfile.userId, userId)).limit(1);
  return row ?? null;
}

export async function upsertInvestorProfile(
  db: Db,
  input: {
    userId: string;
    answers: Record<string, string>;
    bandId: string;
    score: number;
    constraints: string[];
    griTiltEnabled: boolean;
    contextTiltEnabled?: boolean;
  },
): Promise<InvestorProfileRow> {
  return db.transaction(async (tx) => {
    const now = new Date();
    const [row] = await tx
      .insert(investorProfile)
      .values({ ...input, createdAt: now, updatedAt: now })
      .onConflictDoUpdate({
        target: investorProfile.userId,
        set: {
          answers: input.answers,
          bandId: input.bandId,
          score: input.score,
          constraints: input.constraints,
          griTiltEnabled: input.griTiltEnabled,
          ...(input.contextTiltEnabled !== undefined ? { contextTiltEnabled: input.contextTiltEnabled } : {}),
          updatedAt: now,
        },
      })
      .returning();
    await tx.insert(investorProfileHistory).values({
      userId: input.userId,
      answers: input.answers,
      bandId: input.bandId,
      action: "upsert",
      changedAt: now,
    });
    return row!;
  });
}

/** Xoá THẬT hồ sơ; history 'delete' KHÔNG kèm answers. Trả false nếu không có hồ sơ. */
export async function deleteInvestorProfile(db: Db, userId: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    const deleted = await tx.delete(investorProfile).where(eq(investorProfile.userId, userId)).returning();
    if (deleted.length === 0) return false;
    await tx.insert(investorProfileHistory).values({
      userId,
      answers: null,
      bandId: null,
      action: "delete",
    });
    return true;
  });
}
