-- Брони: кто (user_id), где (room_id), когда (starts_at … ends_at).
-- Комнату с бронями удалить нельзя (RESTRICT): сначала разберись с бронями.
-- Пользователя удаляем вместе с его бронями (CASCADE).
CREATE TABLE bookings (
  id         integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room_id    integer     NOT NULL REFERENCES rooms (id) ON DELETE RESTRICT,
  user_id    integer     NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  title      text        NOT NULL,
  starts_at  timestamptz NOT NULL,
  ends_at    timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT bookings_time_check CHECK (ends_at > starts_at)
);
