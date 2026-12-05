-- Пользователи. Роль — строка с CHECK, email уникален без учёта регистра.
CREATE TABLE users (
  id         integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email      text        NOT NULL CHECK (email LIKE '%_@_%'),
  role       text        NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- UNIQUE (email) различал бы Anna@… и anna@…. Уникальный индекс по выражению — нет.
CREATE UNIQUE INDEX users_email_lower_key ON users (lower(email));
