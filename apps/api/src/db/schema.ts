import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  unique,
  real,
  uuid,
} from "drizzle-orm/pg-core";

// Bảng lõi Module A theo plan v0.2 mục 5 (product-plan.md).
// `user_id` hiện chưa có bảng User tham chiếu — FK sẽ thêm ở WP dựng bảng User.

export const assetClass = pgTable("asset_class", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const assetGroup = pgTable(
  "asset_group",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id").notNull(),
    name: text("name").notNull(),
    /**
     * si-assets-1 (D1): mã asset_class của NHÓM ĐỊNH SẴN. NULL = nhóm tự tạo
     * từ trước (hiển thị "Nhóm cũ", giữ nguyên dữ liệu). Unique theo (user, class)
     * → mỗi người có tối đa 1 nhóm mặc định cho mỗi loại tài sản.
     */
    classCode: text("class_code"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique("asset_group_user_name_uq").on(t.userId, t.name),
    unique("asset_group_user_class_uq").on(t.userId, t.classCode),
  ],
);

export const assetItem = pgTable(
  "asset_item",
  {
    id: serial("id").primaryKey(),
    classId: integer("class_id")
      .notNull()
      .references(() => assetClass.id),
    groupId: integer("group_id")
      .notNull()
      .references(() => assetGroup.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    currency: text("currency").notNull().default("VND"),
    unit: text("unit"), // đơn vị tính: "chỉ", "lượng", "gram", "cổ phiếu", "m²", "_USD"… — null = mặc định theo loại tài sản
    valuationMode: text("valuation_mode").notNull().default("manual"),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [check("asset_item_valuation_mode_ck", sql`${t.valuationMode} in ('auto', 'manual', 'cashflow')`)],
);

export const transaction = pgTable(
  "transaction",
  {
    id: serial("id").primaryKey(),
    itemId: integer("item_id")
      .notNull()
      .references(() => assetItem.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    qty: numeric("qty", { precision: 24, scale: 8 }),
    price: numeric("price", { precision: 24, scale: 4 }),
    fee: numeric("fee", { precision: 24, scale: 4 }).notNull().default("0"),
    date: timestamp("date", { withTimezone: true }).notNull(),
    note: text("note"),
  },
  (t) => [
    check(
      "transaction_type_ck",
      sql`${t.type} in ('buy', 'sell', 'deposit', 'withdraw', 'interest', 'dividend', 'rental_income', 'revaluation', 'fee', 'other', 'escrow')`,
    ),
  ],
);

// Partition theo tháng: bảng khai báo PARTITION BY RANGE (ts) qua SQL migration
// (drizzle-kit chưa hỗ trợ khai báo partition); partition mặc định bắt mọi khoảng,
// job định giá sẽ tạo partition tháng khi cần — xem drizzle/0000_*.sql.
export const priceSnapshot = pgTable(
  "price_snapshot",
  {
    symbol: text("symbol").notNull(),
    ts: timestamp("ts", { withTimezone: true }).notNull(),
    price: numeric("price", { precision: 24, scale: 8 }).notNull(),
    source: text("source").notNull(),
  },
  (t) => [primaryKey({ columns: [t.symbol, t.ts] })],
);

export type AssetClass = typeof assetClass.$inferSelect;
export type AssetGroup = typeof assetGroup.$inferSelect;
export type AssetItem = typeof assetItem.$inferSelect;
export type Transaction = typeof transaction.$inferSelect;
export type PriceSnapshot = typeof priceSnapshot.$inferSelect;

// Bảng app_user — Auth/User MVP (B3-N16). Password hash format
// `scrypt$<saltHex>$<hashHex>` — node:crypto scryptSync (KHÔNG bcrypt dep).
export const appUser = pgTable("app_user", {
  id: uuid("id").primaryKey().defaultRandom(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// J5a — Hồ sơ nhà đầu tư (B3-J5a). 1 hồ sơ/user (PK = user_id). answers = map
// questionId → optionId của bảng hỏi J1; band_id/score do scoreProfile tính lúc lưu.
export const investorProfile = pgTable("investor_profile", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => appUser.id, { onDelete: "cascade" }),
  answers: jsonb("answers").$type<Record<string, string>>().notNull(),
  bandId: text("band_id").notNull(),
  score: integer("score").notNull(),
  constraints: text("constraints").array().notNull().default(sql`'{}'::text[]`),
  griTiltEnabled: boolean("gri_tilt_enabled").notNull().default(true),
  /** Áp 3 chỉ báo bối cảnh (VIX / MA200 / USD-VND) vào phân bổ — mặc định TẮT (nghiên cứu 03/12) */
  contextTiltEnabled: boolean("context_tilt_enabled").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// Lịch sử thay đổi hồ sơ. action 'delete' KHÔNG lưu answers (quyền xoá dữ liệu —
// plan mục 8); history giữ lại sau khi xoá hồ sơ nên không FK cascade theo hồ sơ.
export const investorProfileHistory = pgTable("investor_profile_history", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => appUser.id, { onDelete: "cascade" }),
  answers: jsonb("answers").$type<Record<string, string>>(),
  bandId: text("band_id"),
  changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  action: text("action").notNull(),
}, (t) => [check("investor_profile_history_action_ck", sql`${t.action} in ('upsert', 'delete')`)]);

// A7 — Nhật ký thao tác (audit log). user_id NULL cho đăng nhập thất bại với username không tồn tại
// (không lưu username nguyên văn — chỉ HMAC rút gọn + độ dài trong summary). summary KHÔNG chứa mật khẩu/
// token/secret và KHÔNG chứa giá trị dữ liệu — chỉ tên trường đã đổi. Xoá tài khoản ⇒ cascade xoá nhật ký.
export const auditLog = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id").references(() => appUser.id, { onDelete: "cascade" }),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: text("entity_id"),
  summary: jsonb("summary").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
});

export type AuditLogRow = typeof auditLog.$inferSelect;
export type InvestorProfileRow = typeof investorProfile.$inferSelect;

// K4 — danh sách theo dõi mã VN30 + "nhật ký luận điểm" do người dùng tự ghi (thay cho tín hiệu).
export const watchlistItem = pgTable(
  "watchlist_item",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    symbol: text("symbol").notNull(),
    note: text("note"),
    /** Ngưỡng biến động giá 1 phiên (%) để vào chuông */
    alertPct: real("alert_pct").notNull().default(5),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("watchlist_user_symbol_uq").on(t.userId, t.symbol)],
);
export type WatchlistItemRow = typeof watchlistItem.$inferSelect;
