CREATE TABLE bookings (
  id      serial PRIMARY KEY,
  room_id integer NOT NULL REFERENCES rooms (id),
  title   text NOT NULL
);
