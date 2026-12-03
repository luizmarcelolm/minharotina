CREATE TABLE "admin_child_access" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"admin_id" text NOT NULL,
	"child_id" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "invite" ADD COLUMN "access_child_ids" text[];--> statement-breakpoint
ALTER TABLE "admin_child_access" ADD CONSTRAINT "admin_child_access_admin_id_user_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_child_access" ADD CONSTRAINT "admin_child_access_child_id_user_id_fk" FOREIGN KEY ("child_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "admin_child_access_idx" ON "admin_child_access" USING btree ("admin_id","child_id");--> statement-breakpoint
CREATE INDEX "admin_child_access_child_idx" ON "admin_child_access" USING btree ("child_id");