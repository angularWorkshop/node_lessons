-- Одна комната — одно время — одна бронь. Правило живёт в схеме и работает для ЛЮБОГО,
-- кто пишет в таблицу: API, импорт, админка, другой сервис.
-- btree_gist нужен, чтобы в одном GiST-индексе сравнивать integer через = и диапазоны через &&.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- tstzrange по умолчанию полуоткрытый [начало, конец): брони встык (10:00 после 10:00) не пересекаются.
ALTER TABLE bookings ADD CONSTRAINT bookings_no_overlap
  EXCLUDE USING gist (room_id WITH =, tstzrange(starts_at, ends_at) WITH &&);
