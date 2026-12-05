-- Custom SQL migration (drizzle-kit generate --custom): EXCLUDE drizzle-kit описать не умеет,
-- поэтому пишем руками. Одна комната — одно время — одна бронь; встык ([) по умолчанию) — можно.
CREATE EXTENSION IF NOT EXISTS btree_gist;
--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_no_overlap"
  EXCLUDE USING gist ("room_id" WITH =, tstzrange("starts_at", "ends_at") WITH &&);
