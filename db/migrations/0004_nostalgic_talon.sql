ALTER TABLE "user" ADD COLUMN "group_id" text;--> statement-breakpoint
CREATE INDEX "user_group_id_idx" ON "user" USING btree ("group_id");--> statement-breakpoint
UPDATE "user" SET "group_id" = "id" WHERE "role" = 'admin' AND "group_id" IS NULL;--> statement-breakpoint
UPDATE "user" AS u SET "group_id" = c."group_id" FROM "user" AS c WHERE u."created_by" = c."id" AND u."role" = 'user' AND c."role" = 'admin' AND u."group_id" IS NULL;
