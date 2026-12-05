-- btree_gist нужен, чтобы в одном GiST-ограничении сравнивать integer (=) и диапазоны (&&).
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE bookings (
  id        serial PRIMARY KEY,
  room_id   integer NOT NULL REFERENCES rooms (id) ON DELETE CASCADE,
  user_id   integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  title     text NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at   timestamptz NOT NULL,
  CHECK (ends_at > starts_at),
  -- Две брони одной комнаты не могут пересекаться: [starts_at, ends_at) && [...]. Нарушение — код 23P01.
  CONSTRAINT bookings_no_overlap EXCLUDE USING gist (room_id WITH =, tstzrange(starts_at, ends_at) WITH &&)
);

-- Индекс под keyset-пагинацию: ORDER BY starts_at, id и WHERE (starts_at, id) > ($1, $2).
CREATE INDEX bookings_starts_at_id ON bookings (starts_at, id);
