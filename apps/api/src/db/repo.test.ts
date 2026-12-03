import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { transaction } from "./schema.js";
import {
  createAssetGroup,
  createAssetItem,
  createTransaction,
  createDb,
  deleteAssetItem,
  getAssetItem,
  insertPriceSnapshot,
  listAssetClasses,
  listAssetGroups,
  listAssetItems,
  listPriceSnapshots,
  listTransactions,
  updateAssetItem,
} from "./repo.js";
import { uniqueTestDbName } from "../test-db.js";

// Test chạy trên DB test riêng `si_test_<pid>_<hex6>` (duy nhất mỗi lượt): tạo từ container si-postgres, migrate,
// chạy test, rồi XÓA DB sau khi xong (luật 0.10 — không để rác DB test).
const HOST = "127.0.0.1:5533";
const CREDENTIALS = "si:si_local_dev";
const TEST_DB = uniqueTestDbName();
const ADMIN_URL = `postgresql://${CREDENTIALS}@${HOST}/postgres`;
const TEST_URL = `postgresql://${CREDENTIALS}@${HOST}/${TEST_DB}`;

let adminPool: Pool;
let pool: Pool;
let db: ReturnType<typeof createDb>["db"];

const userId = crypto.randomUUID();

beforeAll(async () => {
  adminPool = new Pool({ connectionString: ADMIN_URL });
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.query(`CREATE DATABASE ${TEST_DB}`);
  const created = createDb(TEST_URL);
  pool = created.pool;
  db = created.db;
  await migrate(db, { migrationsFolder: "./drizzle" });
}, 30_000);

afterAll(async () => {
  await pool.end();
  await adminPool.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
  await adminPool.end();
});

describe("migrations + seed (AC1)", () => {
  it("DB trống migrate sạch và có đúng 10 asset class chuẩn", async () => {
    const classes = await listAssetClasses(db);
    expect(classes).toHaveLength(10);
    expect(classes.map((c) => c.code)).toEqual([
      "cash",
      "securities",
      "crypto",
      "gold",
      "real_estate",
      "vehicle",
      "insurance",
      "loan_receivable",
      "debt",
      "other",
    ]);
    expect(classes[0]?.name).toBe("Tiền mặt / Tiết kiệm");
  });

  it("price_snapshot là bảng partition theo RANGE(ts)", async () => {
    const res = await pool.query<{ relkind: string }>(
      `SELECT relkind FROM pg_class WHERE relname = 'price_snapshot'`,
    );
    // relkind 'p' = partitioned table
    expect(res.rows[0]?.relkind).toBe("p");
  });
});

describe("CRUD asset group + asset item", () => {
  it("tạo / đọc / sửa / xóa đủ vòng đời", async () => {
    const group = await createAssetGroup(db, { userId, name: "Đất nền Long An" });
    expect(group.id).toBeGreaterThan(0);

    const groups = await listAssetGroups(db, userId);
    expect(groups).toHaveLength(1);

    const [cash] = await listAssetClasses(db).then(
      (cs) => cs.filter((c) => c.code === "cash"),
    );
    const item = await createAssetItem(db, {
      classId: cash!.id,
      groupId: group.id,
      name: "Sổ tiết kiệm Vietcombank",
      meta: { bank: "VCB", term_months: 12 },
    });
    expect(item.currency).toBe("VND");
    expect(item.valuationMode).toBe("manual");
    expect(item.meta).toEqual({ bank: "VCB", term_months: 12 });

    const fetched = await getAssetItem(db, item.id);
    expect(fetched?.name).toBe("Sổ tiết kiệm Vietcombank");

    const updated = await updateAssetItem(db, item.id, {
      name: "Sổ tiết kiệm VCB 12 tháng",
      valuationMode: "auto",
    });
    expect(updated?.name).toBe("Sổ tiết kiệm VCB 12 tháng");
    expect(updated?.valuationMode).toBe("auto");

    expect((await listAssetItems(db, group.id)).map((i) => i.id)).toEqual([item.id]);

    const removed = await deleteAssetItem(db, item.id);
    expect(removed?.id).toBe(item.id);
    expect(await getAssetItem(db, item.id)).toBeNull();
  });

  it("từ chối valuation_mode không hợp lệ (DB constraint)", async () => {
    const group = await createAssetGroup(db, { userId, name: "Nhóm check" });
    const [gold] = await listAssetClasses(db).then((cs) => cs.filter((c) => c.code === "gold"));
    await expectDbConstraint(
      createAssetItem(db, {
        classId: gold!.id,
        groupId: group.id,
        name: "X",
        valuationMode: "sometimes" as "auto",
      }),
      "asset_item_valuation_mode_ck",
    );
  });
});

describe("transaction", () => {
  it("ghi nhận đủ các loại gồm revaluation, và cascade xóa theo item", async () => {
    const group = await createAssetGroup(db, { userId, name: "Danh mục CK" });
    const [securities] = await listAssetClasses(db).then(
      (cs) => cs.filter((c) => c.code === "securities"),
    );
    const item = await createAssetItem(db, {
      classId: securities!.id,
      groupId: group.id,
      name: "VIC",
    });

    const buy = await createTransaction(db, {
      itemId: item.id,
      type: "buy",
      qty: "100",
      price: "45000",
      fee: "15000",
      date: new Date("2026-10-01T03:00:00+07:00"),
      note: "mua đợt 1",
    });
    expect(buy.id).toBeGreaterThan(0);

    const reval = await createTransaction(db, {
      itemId: item.id,
      type: "revaluation",
      price: "52000",
      date: new Date("2026-10-20T03:00:00+07:00"),
      note: "định giá lại BĐS/quy mô",
    });
    expect(reval.type).toBe("revaluation");

    const txs = await listTransactions(db, item.id);
    expect(txs.map((t) => t.type)).toEqual(["buy", "revaluation"]);

    await deleteAssetItem(db, item.id);
    const left = await db.select().from(transaction);
    expect(left.find((t) => t.id === buy.id)).toBeUndefined();
  });

  it("từ chối type ngoài danh sách (DB constraint)", async () => {
    const group = await createAssetGroup(db, { userId, name: "Nhóm tx" });
    const [cash] = await listAssetClasses(db).then((cs) => cs.filter((c) => c.code === "cash"));
    const item = await createAssetItem(db, {
      classId: cash!.id,
      groupId: group.id,
      name: "Ví tiền",
    });
    await expectDbConstraint(
      createTransaction(db, {
        itemId: item.id,
        type: "hack" as "other",
        date: new Date(),
      }),
      "transaction_type_ck",
    );
  });
});

describe("price_snapshot", () => {
  it("insert và đọc lại theo symbol, mới nhất lên đầu", async () => {
    await insertPriceSnapshot(db, {
      symbol: "VIC",
      ts: new Date("2026-10-20T08:00:00+07:00"),
      price: "52000",
      source: "test",
    });
    await insertPriceSnapshot(db, {
      symbol: "VIC",
      ts: new Date("2026-10-21T08:00:00+07:00"),
      price: "53500",
      source: "test",
    });
    await insertPriceSnapshot(db, {
      symbol: "GOLD-SJC",
      ts: new Date("2026-10-21T08:00:00+07:00"),
      price: "8900000",
      source: "test",
    });

    const snaps = await listPriceSnapshots(db, "VIC");
    expect(snaps.map((s) => Number(s.price))).toEqual([53500, 52000]);
    expect((await listPriceSnapshots(db, "GOLD-SJC")).map((s) => s.source)).toEqual(["test"]);
  });
});

/** Drizzle bọc lỗi pg trong DrizzleQueryError — kiểm tra constraint qua `cause`. */
async function expectDbConstraint(promise: Promise<unknown>, constraint: string) {
  const err = (await promise.then(
    () => null,
    (e: unknown) => e,
  )) as { cause?: { message?: string } } | null;
  expect(err).toBeInstanceOf(Error);
  expect(err?.cause?.message ?? "").toContain(constraint);
}
