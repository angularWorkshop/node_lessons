CREATE TABLE bookings (
  id        serial PRIMARY KEY,
  room_id   integer NOT NULL REFERENCES rooms (id) ON DELETE CASCADE,
  title     text NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at   timestamptz NOT NULL,
  CHECK (ends_at > starts_at)
);
