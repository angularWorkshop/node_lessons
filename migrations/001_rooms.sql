-- Комнаты для бронирования. Поля те же, что у комнаты в S2: name, capacity, equipment.
CREATE TABLE rooms (
  id         integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       text        NOT NULL UNIQUE,
  capacity   integer     NOT NULL CHECK (capacity BETWEEN 1 AND 1000),
  equipment  text[]      NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
