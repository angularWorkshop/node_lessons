-- Внешний ключ не создаёт индекс сам. Без него «мои брони» и ON DELETE CASCADE
-- при удалении пользователя читают всю таблицу bookings.
-- Вторая колонка starts_at заодно отдаёт брони пользователя уже в нужном порядке.
CREATE INDEX bookings_user_id_starts_at_idx ON bookings (user_id, starts_at);

-- Составной индекс выше не помогает запросу только по времени: ведущая колонка в нём user_id.
CREATE INDEX bookings_starts_at_idx ON bookings (starts_at);
