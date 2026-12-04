ALTER TABLE "asset_group" ADD COLUMN "class_code" text;--> statement-breakpoint
ALTER TABLE "asset_group" ADD CONSTRAINT "asset_group_user_class_uq" UNIQUE("user_id","class_code");