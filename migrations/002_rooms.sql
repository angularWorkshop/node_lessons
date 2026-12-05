CREATE TABLE rooms (
  id        serial PRIMARY KEY,
  name      text NOT NULL UNIQUE,
  capacity  integer NOT NULL CHECK (capacity BETWEEN 1 AND 1000),
  equipment text[] NOT NULL DEFAULT '{}'
);
