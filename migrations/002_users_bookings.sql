-- Пользователи — авторы броней. Как в S4: роль — строка с CHECK, email уникален без учёта регистра.
-- Пароля пока нет: password_hash добавит S6.
CREATE TABLE users (
  id         serial PRIMARY KEY,
  email      text NOT NULL CHECK (email LIKE '%_@_%'),
  role       text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);
-- UNIQUE (email) различал бы Anna@… и anna@…. Уникальный индекс по выражению — нет.
CREATE UNIQUE INDEX users_email_lower_key ON users (lower(email));

CREATE TABLE bookings (
  id        serial PRIMARY KEY,
  room_id   integer NOT NULL REFERENCES rooms (id),
  user_id   integer NOT NULL REFERENCES users (id),
  title     text NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at   timestamptz NOT NULL,
  CHECK (ends_at > starts_at)
);
