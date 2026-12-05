CREATE TABLE rooms (
  id       serial PRIMARY KEY,
  name     text NOT NULL UNIQUE,
  capacity integer NOT NULL CHECK (capacity > 0)
);
