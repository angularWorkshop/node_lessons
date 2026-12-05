# Брони и внешние ключи

## Что здесь важно понять
- Бронь связывает комнату и пользователя. Колонки `room_id` и `user_id` хранят их `id`, а **внешний ключ** (`REFERENCES rooms (id)`) гарантирует, что такая комната действительно есть. Бронь «в никуда» база не примет: ошибка `23503`.
- Внешний ключ работает и в обратную сторону: что делать, если удаляют комнату или пользователя? Это решает `ON DELETE`:
  - `RESTRICT` — удаление запрещено, пока есть ссылки (ошибка `23001`). `NO ACTION` (по умолчанию) почти то же, но проверяется в конце команды и даёт `23503`. Бронирования — история и деньги, поэтому комнату с бронями молча удалять нельзя.
  - `CASCADE` — ссылающиеся строки удаляются вместе с родителем. Удалили аккаунт — удалились его брони.
  - `SET NULL` — ссылка обнуляется (колонка должна допускать `NULL`).
- Ограничение на несколько колонок пишут отдельной строкой и называют явно: `CONSTRAINT bookings_time_check CHECK (ends_at > starts_at)`. Без имени Postgres назовёт его `bookings_check`, и по такому имени в ошибке уже ничего не понять.
- Время брони — `timestamptz`. Postgres хранит момент в UTC, а смещение из входной строки (`+03:00`) учитывает при записи. В JS приходит `Date`, и путаницы с поясами нет.
- Postgres **не создаёт индекс** на колонке внешнего ключа автоматически (на первичном ключе — создаёт). Почему это важно для `CASCADE` и `JOIN`, увидим в теме 20.

## Небольшой пример
```sql
CREATE TABLE comments (
  id      integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  post_id integer NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
  body    text    NOT NULL
);
```
Ограничение получит имя `comments_post_id_fkey` — по шаблону `<таблица>_<колонка>_fkey`.

## Почему это полезно
Без внешних ключей рано или поздно появятся «сироты»: брони удалённых комнат, которые ломают отчёты и `JOIN`. Проверять это в коде ненадёжно: удаление может прийти из админки, скрипта или соседнего сервиса. Правило `ON DELETE` — бизнес-решение, записанное в схему.

## Практика
Напиши `migrations/003_bookings.sql`. Таблицы `rooms` и `users` уже есть. Проверь руками: `npm run dev -- "INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at) VALUES (1, 1, 'x', now(), now())"`.

## Что должно быть в коде
- [ ] таблица `bookings (id, room_id, user_id, title, starts_at, ends_at, created_at)`
- [ ] `room_id … REFERENCES rooms (id) ON DELETE RESTRICT`, `user_id … REFERENCES users (id) ON DELETE CASCADE`
- [ ] `CONSTRAINT bookings_time_check CHECK (ends_at > starts_at)`

## Правила поведения
- [ ] колонки `id:int4, room_id:int4, user_id:int4, title:text, starts_at/ends_at/created_at:timestamptz`, все `NOT NULL`, `id` — identity
- [ ] `10:00+03:00` читается как `Date` `07:00Z`
- [ ] равные или перепутанные начало и конец — `23514` на `bookings_time_check`
- [ ] несуществующая комната — `23503` на `bookings_room_id_fkey`, пользователь — на `bookings_user_id_fkey`
- [ ] удаление комнаты с бронями — `23001` (restrict_violation) на `bookings_room_id_fkey`, бронь остаётся
- [ ] комната без броней удаляется
- [ ] удаление пользователя удаляет его брони, чужие остаются

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # демо из src/
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 17 «Ограничения», упражнение 2. Ветки: `lesson-topic-17-exercise-02-foreign-keys` (старт), `answer-topic-17-exercise-02-foreign-keys` (решение).
