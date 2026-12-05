# Таблица комнат

## Что здесь важно понять
- В S2 комнаты жили в `Map` и пропадали при перезапуске. Теперь они переезжают в Postgres. Здесь это PGlite: настоящий Postgres, собранный в WASM и запущенный прямо в Node. SQL отсюда без изменений заработает на «большом» Postgres.
- Схему описывают **миграции**: файлы `migrations/NNN_*.sql`, которые применяются по порядку и ровно один раз. Готовая миграция не правится, изменения вносят новым файлом. Раннер миграций уже лежит в `src/db.ts`, а в S5 ты напишешь свой.
- Первичный ключ генерирует база. Современный способ — `GENERATED ALWAYS AS IDENTITY`. Старый `serial` делает почти то же самое (его, например, генерирует Drizzle), но identity — стандарт SQL и не даёт по ошибке вставить `id` руками.
- Типы выбирай под смысл: `text` для строк (в Postgres `varchar(n)` не быстрее), `integer` для счётчиков, `text[]` для короткого списка тегов, `timestamptz` для моментов времени. `timestamp` без пояса — частый источник багов, его лучше не брать.
- `NOT NULL`, `UNIQUE` и `CHECK` — это правила данных, которые база соблюдает сама, кто бы ни писал в таблицу.

## Небольшой пример
```sql
CREATE TABLE tags (
  id    integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  label text    NOT NULL UNIQUE,
  score integer NOT NULL DEFAULT 0 CHECK (score >= 0)
);
```
Postgres сам называет ограничения: `tags_label_key` для `UNIQUE`, `tags_score_check` для `CHECK`. По этим именам ошибки потом превращаются в понятные ответы API.

## Почему это полезно
Проверка в коде (`validateRoomInput` из S2) защищает только один вход. Ограничение в схеме защищает данные от всего сразу: от второго сервиса, ручного `psql`, скрипта миграции данных и от гонки двух запросов. Правильная схема — это самая дешёвая валидация.

## Практика
Открой `migrations/001_rooms.sql` и опиши таблицу `rooms`. Посмотреть результат можно так: `npm run dev` покажет колонки, а `npm run dev -- "INSERT INTO rooms (name, capacity) VALUES ('Альфа', 4) RETURNING *"` выполнит любой SQL на свежей базе.

## Что должно быть в коде
- [ ] `migrations/001_rooms.sql` создаёт `rooms` с колонками `id`, `name`, `capacity`, `equipment`, `created_at`
- [ ] `id` — `integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY`
- [ ] `equipment` — `text[]`, по умолчанию `'{}'`; `created_at` — `timestamptz`, по умолчанию `now()`
- [ ] ограничения `NOT NULL`, `UNIQUE (name)`, `CHECK (capacity BETWEEN 1 AND 1000)`

## Правила поведения
- [ ] колонок ровно пять, в порядке `id, name, capacity, equipment, created_at`
- [ ] типы: `int4`, `text`, `int4`, `_text` (массив `text`), `timestamptz`
- [ ] все колонки `NOT NULL`
- [ ] `id` — identity `ALWAYS` и единственная колонка первичного ключа
- [ ] три вставки получают `id` 1, 2, 3
- [ ] вставка с явным `id` падает с кодом `428C9`
- [ ] без `equipment` в строке оказывается `[]`, а `created_at` — текущий момент (приходит в JS как `Date`)
- [ ] повтор имени — ошибка `23505` на ограничении `rooms_name_key`
- [ ] вместимости 1 и 1000 проходят, 0 и 1001 — ошибка `23514` на `rooms_capacity_check`

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # демо из src/
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 15 «Таблицы, типы, ключи», упражнение 1. Ветки: `lesson-topic-15-exercise-01-rooms-table` (старт), `answer-topic-15-exercise-01-rooms-table` (решение).
