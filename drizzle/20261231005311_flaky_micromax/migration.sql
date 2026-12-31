CREATE TABLE "achievement_unlock" (
	"achievement_id" text,
	"user_id" text,
	"unlocked_at" timestamp with time zone NOT NULL,
	CONSTRAINT "achievement_unlock_pkey" PRIMARY KEY("user_id","achievement_id")
);
--> statement-breakpoint
ALTER TABLE "achievement_unlock" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "artwork_progress" (
	"artwork_id" text,
	"user_id" text,
	"puzzle_signature" text NOT NULL,
	"attempt" integer DEFAULT 1 NOT NULL,
	"painted_cells" bytea NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "artwork_progress_pkey" PRIMARY KEY("user_id","artwork_id")
);
--> statement-breakpoint
ALTER TABLE "artwork_progress" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "imported_artwork" (
	"id" text,
	"user_id" text,
	"name" text,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"palette" text[],
	"target_pixels" bytea,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "imported_artwork_pkey" PRIMARY KEY("user_id","id"),
	CONSTRAINT "imported_artwork_content_check" CHECK (num_nonnulls("name", "palette", "target_pixels") = case when "deleted_at" is null then 3 else 0 end)
);
--> statement-breakpoint
ALTER TABLE "imported_artwork" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "puzzle_completion" (
	"artwork_id" text,
	"user_id" text,
	"source" text NOT NULL,
	CONSTRAINT "puzzle_completion_pkey" PRIMARY KEY("user_id","artwork_id")
);
--> statement-breakpoint
ALTER TABLE "puzzle_completion" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "account" (
	"access_token" text,
	"access_token_expires_at" timestamp,
	"account_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"id" text PRIMARY KEY,
	"id_token" text,
	"password" text,
	"provider_id" text NOT NULL,
	"refresh_token" text,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"updated_at" timestamp NOT NULL,
	"user_id" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "account" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "session" (
	"created_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	"id" text PRIMARY KEY,
	"ip_address" text,
	"token" text NOT NULL UNIQUE,
	"updated_at" timestamp NOT NULL,
	"user_agent" text,
	"user_id" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "session" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "user" (
	"created_at" timestamp DEFAULT now() NOT NULL,
	"email" text NOT NULL UNIQUE,
	"email_verified" boolean DEFAULT false NOT NULL,
	"id" text PRIMARY KEY,
	"image" text,
	"import_limit" integer,
	"name" text NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "verification" (
	"created_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	"id" text PRIMARY KEY,
	"identifier" text NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"value" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "verification" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "account_user_id_idx" ON "account" ("user_id");--> statement-breakpoint
CREATE INDEX "session_user_id_idx" ON "session" ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" ("identifier");--> statement-breakpoint
ALTER TABLE "achievement_unlock" ADD CONSTRAINT "achievement_unlock_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "artwork_progress" ADD CONSTRAINT "artwork_progress_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "imported_artwork" ADD CONSTRAINT "imported_artwork_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "puzzle_completion" ADD CONSTRAINT "puzzle_completion_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;