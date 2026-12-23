CREATE TABLE "post_likes" (
	"post_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	CONSTRAINT "post_likes_post_id_user_id_pk" PRIMARY KEY("post_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "post_likes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP INDEX "agenda_bookmarks_session_user_idx";--> statement-breakpoint
DROP INDEX "event_staff_event_user_idx";--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "reminder_sent_at" timestamp;--> statement-breakpoint
ALTER TABLE "post_likes" ADD CONSTRAINT "post_likes_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_likes" ADD CONSTRAINT "post_likes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Exact duplicates must go first. The oldest row of each pair stays.
DELETE FROM "agenda_bookmarks" a USING "agenda_bookmarks" b WHERE a.session_id = b.session_id AND a.user_id = b.user_id AND (a.created_at, a.id) > (b.created_at, b.id);--> statement-breakpoint
DELETE FROM "event_staff" a USING "event_staff" b WHERE a.event_id = b.event_id AND a.user_id = b.user_id AND (a.created_at, a.id) > (b.created_at, b.id);--> statement-breakpoint
UPDATE "event_staff" SET "permissions" = '["scan_tickets"]'::jsonb WHERE "permissions" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "agenda_bookmarks_session_user_idx" ON "agenda_bookmarks" USING btree ("session_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "event_staff_event_user_idx" ON "event_staff" USING btree ("event_id","user_id");