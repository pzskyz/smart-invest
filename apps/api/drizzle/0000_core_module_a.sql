CREATE TABLE "asset_class" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "asset_class_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "asset_group" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "asset_group_user_name_uq" UNIQUE("user_id","name")
);
--> statement-breakpoint
CREATE TABLE "asset_item" (
	"id" serial PRIMARY KEY NOT NULL,
	"class_id" integer NOT NULL,
	"group_id" integer NOT NULL,
	"name" text NOT NULL,
	"currency" text DEFAULT 'VND' NOT NULL,
	"valuation_mode" text DEFAULT 'manual' NOT NULL,
	"meta" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "asset_item_valuation_mode_ck" CHECK ("asset_item"."valuation_mode" in ('auto', 'manual'))
);
--> statement-breakpoint
CREATE TABLE "price_snapshot" (
	"symbol" text NOT NULL,
	"ts" timestamp with time zone NOT NULL,
	"price" numeric(24, 8) NOT NULL,
	"source" text NOT NULL,
	CONSTRAINT "price_snapshot_symbol_ts_pk" PRIMARY KEY("symbol","ts")
) PARTITION BY RANGE ("ts");
--> statement-breakpoint
-- Partition mặc định bắt mọi khoảng thời gian để insert luôn thành công; job định
-- giá sau này sẽ tạo partition từng tháng (drizzle-kit chưa hỗ trợ khai báo partition,
-- phần này chỉnh tay trong migration — migration đã commit thì bất biến).
CREATE TABLE "price_snapshot_default" PARTITION OF "price_snapshot" DEFAULT;
--> statement-breakpoint
CREATE TABLE "transaction" (
	"id" serial PRIMARY KEY NOT NULL,
	"item_id" integer NOT NULL,
	"type" text NOT NULL,
	"qty" numeric(24, 8),
	"price" numeric(24, 4),
	"fee" numeric(24, 4) DEFAULT '0' NOT NULL,
	"date" timestamp with time zone NOT NULL,
	"note" text,
	CONSTRAINT "transaction_type_ck" CHECK ("transaction"."type" in ('buy', 'sell', 'deposit', 'withdraw', 'interest', 'dividend', 'rental_income', 'revaluation', 'fee', 'other'))
);
--> statement-breakpoint
ALTER TABLE "asset_item" ADD CONSTRAINT "asset_item_class_id_asset_class_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."asset_class"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asset_item" ADD CONSTRAINT "asset_item_group_id_asset_group_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."asset_group"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_item_id_asset_item_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."asset_item"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Seed 10 asset class chuẩn — plan mục 4.1 (A1)
INSERT INTO "asset_class" ("code", "name", "sort_order") VALUES
	('cash', 'Tiền mặt / Tiết kiệm', 1),
	('securities', 'Chứng khoán (cổ phiếu, trái phiếu, quỹ/ETF)', 2),
	('crypto', 'Crypto', 3),
	('gold', 'Vàng / kim khí quý', 4),
	('real_estate', 'Bất động sản', 5),
	('vehicle', 'Phương tiện', 6),
	('insurance', 'Bảo hiểm', 7),
	('loan_receivable', 'Khoản cho vay / phải thu', 8),
	('debt', 'Nợ phải trả (thẻ, vay)', 9),
	('other', 'Khác', 10)
ON CONFLICT ("code") DO NOTHING;