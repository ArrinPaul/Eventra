CREATE TABLE "stage_messages" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"event_id" uuid NOT NULL,
	"sender_id" text NOT NULL,
	"recipient_id" text,
	"is_host" boolean NOT NULL,
	"type" text NOT NULL,
	"payload" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "stage_messages" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "stage_presence" (
	"event_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"last_seen" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "stage_presence_event_id_user_id_pk" PRIMARY KEY("event_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "stage_presence" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "stage_messages" ADD CONSTRAINT "stage_messages_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stage_messages" ADD CONSTRAINT "stage_messages_sender_id_users_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stage_presence" ADD CONSTRAINT "stage_presence_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stage_presence" ADD CONSTRAINT "stage_presence_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "stage_messages_event_idx" ON "stage_messages" USING btree ("event_id","id");