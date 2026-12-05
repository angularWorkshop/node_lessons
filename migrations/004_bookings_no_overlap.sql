-- Две брони одной комнаты не должны пересекаться по времени.
-- btree_gist позволяет смешать в одном GiST-индексе обычное равенство (room_id WITH =)
-- и пересечение диапазонов (tstzrange WITH &&).
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- tstzrange(starts_at, ends_at) по умолчанию полуоткрытый: [начало, конец).
-- Поэтому бронь 10:00–11:00 и бронь 11:00–12:00 не пересекаются.
ALTER TABLE bookings
  ADD CONSTRAINT bookings_no_overlap
  EXCLUDE USING gist (room_id WITH =, tstzrange(starts_at, ends_at) WITH &&);
