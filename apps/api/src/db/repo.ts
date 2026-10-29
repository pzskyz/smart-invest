import { desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import {
  assetClass,
  assetGroup,
  assetItem,
  priceSnapshot,
  transaction,
  type AssetGroup,
  type AssetItem,
  type AssetClass,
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
  | "other";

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

export function listAssetGroups(db: Db, userId: string): Promise<AssetGroup[]> {
  return db
    .select()
    .from(assetGroup)
    .where(eq(assetGroup.userId, userId))
    .orderBy(assetGroup.createdAt);
}

export async function createAssetItem(
  db: Db,
  input: {
    classId: number;
    groupId: number;
    name: string;
    currency?: string;
    valuationMode?: "auto" | "manual";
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

export async function updateAssetItem(
  db: Db,
  id: number,
  patch: Partial<Pick<AssetItem, "name" | "currency" | "valuationMode" | "meta">>,
): Promise<AssetItem | null> {
  const [row] = await db.update(assetItem).set(patch).where(eq(assetItem.id, id)).returning();
  return row ?? null;
}

export async function deleteAssetItem(db: Db, id: number): Promise<AssetItem | null> {
  const [row] = await db.delete(assetItem).where(eq(assetItem.id, id)).returning();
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
