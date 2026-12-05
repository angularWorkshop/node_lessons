CREATE TABLE bookings (
  id        serial PRIMARY KEY,
  room_id   integer NOT NULL REFERENCES rooms (id),
  title     text NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at   timestamptz NOT NULL,
  CHECK (ends_at > starts_at)
);

CREATE TABLE booking_attendees (
  booking_id integer NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
  email      text NOT NULL CHECK (email LIKE '%_@_%'),
  PRIMARY KEY (booking_id, email)
);
