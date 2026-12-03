-- 0004: Hồ sơ nhà đầu tư (J5a) — investor_profile (1/user) + investor_profile_history.
--  Chỉ THÊM bảng mới; không đụng bảng cũ. Lịch sử action 'delete' không lưu answers.
--  Lưu ý: bỏ câu ALTER asset_item.unit DROP DEFAULT drizzle-kit tự sinh (lệch snapshot cũ,
--  không liên quan J5a).
CREATE TABLE "investor_profile" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"answers" jsonb NOT NULL,
	"band_id" text NOT NULL,
	"score" integer NOT NULL,
	"constraints" text[] DEFAULT '{}'::text[] NOT NULL,
	"gri_tilt_enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "investor_profile_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"answers" jsonb,
	"band_id" text,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"action" text NOT NULL,
	CONSTRAINT "investor_profile_history_action_ck" CHECK ("investor_profile_history"."action" in ('upsert', 'delete'))
);
--> statement-breakpoint
ALTER TABLE "investor_profile" ADD CONSTRAINT "investor_profile_user_id_app_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "investor_profile_history" ADD CONSTRAINT "investor_profile_history_user_id_app_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE cascade ON UPDATE no action;