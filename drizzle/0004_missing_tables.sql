-- These tables were added to the schema without a migration. Some databases already have them from
-- scripts/sync-db.mjs, so every statement here is safe to run whether or not they exist.
DO $$ BEGIN
	ALTER TABLE "sponsor_leads" RENAME COLUMN "scanned_at" TO "created_at";
EXCEPTION WHEN undefined_column OR duplicate_column THEN NULL;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "agenda_bookmarks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "agenda_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"track" text DEFAULT 'Main Stage' NOT NULL,
	"start_time" timestamp with time zone NOT NULL,
	"end_time" timestamp with time zone NOT NULL,
	"speaker_name" text,
	"speaker_title" text,
	"speaker_avatar" text,
	"room_location" text,
	"session_type" text DEFAULT 'talk' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "event_map_nodes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"map_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"category" text DEFAULT 'location' NOT NULL,
	"x" numeric(5, 2) NOT NULL,
	"y" numeric(5, 2) NOT NULL,
	"icon" text DEFAULT 'map-pin',
	"color" text DEFAULT '#6366f1',
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "event_maps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"image_url" text NOT NULL,
	"image_width" integer NOT NULL,
	"image_height" integer NOT NULL,
	"edges" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "event_sponsors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"name" text NOT NULL,
	"tier" text DEFAULT 'gold' NOT NULL,
	"logo_url" text,
	"banner_url" text,
	"website_url" text,
	"careers_url" text,
	"description" text,
	"demo_video_url" text,
	"promo_offer" text,
	"booth_number" text,
	"lead_count" integer DEFAULT 0 NOT NULL,
	"order_index" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "networking_meetings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"requester_id" text NOT NULL,
	"recipient_id" text NOT NULL,
	"title" text NOT NULL,
	"message" text,
	"start_time" timestamp with time zone NOT NULL,
	"end_time" timestamp with time zone NOT NULL,
	"duration_minutes" integer DEFAULT 15 NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"meeting_type" text DEFAULT 'virtual' NOT NULL,
	"location_details" text,
	"room_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "payouts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizer_id" text NOT NULL,
	"amount" numeric(10, 2) NOT NULL,
	"platform_fee" numeric(10, 2) DEFAULT '0' NOT NULL,
	"net_amount" numeric(10, 2) NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"payout_method" text DEFAULT 'bank_transfer' NOT NULL,
	"destination_details" jsonb,
	"transaction_reference" text,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "promo_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid,
	"code" text NOT NULL,
	"discount_type" text DEFAULT 'percentage' NOT NULL,
	"discount_value" numeric(10, 2) NOT NULL,
	"max_uses" integer,
	"used_count" integer DEFAULT 0 NOT NULL,
	"min_order_amount" numeric(10, 2) DEFAULT '0' NOT NULL,
	"expires_at" timestamp,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sponsor_leads" DROP CONSTRAINT IF EXISTS "sponsor_leads_sponsor_id_sponsors_id_fk";
--> statement-breakpoint
ALTER TABLE "sponsor_leads" DROP CONSTRAINT IF EXISTS "sponsor_leads_user_id_users_id_fk";
--> statement-breakpoint
DROP INDEX IF EXISTS "sponsor_leads_sponsor_idx";
--> statement-breakpoint
DROP INDEX IF EXISTS "sponsor_leads_user_idx";
--> statement-breakpoint
ALTER TABLE "event_feedback" ADD COLUMN IF NOT EXISTS "nps_score" integer;
--> statement-breakpoint
ALTER TABLE "event_feedback" ADD COLUMN IF NOT EXISTS "venue_rating" integer;
--> statement-breakpoint
ALTER TABLE "event_feedback" ADD COLUMN IF NOT EXISTS "content_rating" integer;
--> statement-breakpoint
ALTER TABLE "event_feedback" ADD COLUMN IF NOT EXISTS "organization_rating" integer;
--> statement-breakpoint
ALTER TABLE "event_feedback" ADD COLUMN IF NOT EXISTS "highlight" text;
--> statement-breakpoint
ALTER TABLE "event_feedback" ADD COLUMN IF NOT EXISTS "improvement" text;
--> statement-breakpoint
ALTER TABLE "event_feedback" ADD COLUMN IF NOT EXISTS "allow_testimonial" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "agenda_bookmarks" ADD CONSTRAINT "agenda_bookmarks_session_id_agenda_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."agenda_sessions"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "agenda_bookmarks" ADD CONSTRAINT "agenda_bookmarks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "agenda_sessions" ADD CONSTRAINT "agenda_sessions_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "event_map_nodes" ADD CONSTRAINT "event_map_nodes_map_id_event_maps_id_fk" FOREIGN KEY ("map_id") REFERENCES "public"."event_maps"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "event_maps" ADD CONSTRAINT "event_maps_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "event_maps" ADD CONSTRAINT "event_maps_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "event_sponsors" ADD CONSTRAINT "event_sponsors_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "networking_meetings" ADD CONSTRAINT "networking_meetings_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "networking_meetings" ADD CONSTRAINT "networking_meetings_requester_id_users_id_fk" FOREIGN KEY ("requester_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "networking_meetings" ADD CONSTRAINT "networking_meetings_recipient_id_users_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "payouts" ADD CONSTRAINT "payouts_organizer_id_users_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "promo_codes" ADD CONSTRAINT "promo_codes_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "promo_codes" ADD CONSTRAINT "promo_codes_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "agenda_bookmarks_session_user_idx" ON "agenda_bookmarks" USING btree ("session_id","user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "agenda_event_track_idx" ON "agenda_sessions" USING btree ("event_id","track");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "agenda_event_time_idx" ON "agenda_sessions" USING btree ("event_id","start_time");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "event_map_nodes_map_idx" ON "event_map_nodes" USING btree ("map_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "event_maps_event_idx" ON "event_maps" USING btree ("event_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "event_maps_event_unique" ON "event_maps" USING btree ("event_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sponsors_event_tier_idx" ON "event_sponsors" USING btree ("event_id","tier");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meetings_requester_idx" ON "networking_meetings" USING btree ("requester_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meetings_recipient_idx" ON "networking_meetings" USING btree ("recipient_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meetings_event_idx" ON "networking_meetings" USING btree ("event_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meetings_status_idx" ON "networking_meetings" USING btree ("status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "payouts_organizer_idx" ON "payouts" USING btree ("organizer_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "payouts_status_idx" ON "payouts" USING btree ("status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "promo_codes_event_code_idx" ON "promo_codes" USING btree ("event_id","code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "promo_codes_code_idx" ON "promo_codes" USING btree ("code");
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "sponsor_leads" ADD CONSTRAINT "sponsor_leads_sponsor_id_event_sponsors_id_fk" FOREIGN KEY ("sponsor_id") REFERENCES "public"."event_sponsors"("id") ON DELETE cascade ON UPDATE no action NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "sponsor_leads" ADD CONSTRAINT "sponsor_leads_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sponsor_leads_sponsor_user_idx" ON "sponsor_leads" USING btree ("sponsor_id","user_id");
