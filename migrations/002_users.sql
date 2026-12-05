-- Пользователи — как в S5 (роль с CHECK, email уникален без учёта регистра) плюс хэш пароля.
-- Email код всё равно приводит к нижнему регистру: так его проще искать при логине.
CREATE TABLE users (
  id            serial PRIMARY KEY,
  email         text NOT NULL CHECK (email LIKE '%_@_%'),
  password_hash text NOT NULL,
  role          text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at    timestamptz NOT NULL DEFAULT now()
);
-- UNIQUE (email) различал бы Anna@… и anna@…. Уникальный индекс по выражению — нет.
CREATE UNIQUE INDEX users_email_lower_key ON users (lower(email));
