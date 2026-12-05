# RoomsRepository на Drizzle

## Что здесь важно понять
- Репозиторий из topic-23 окупается именно сейчас. Меняем, **как** комнаты читаются из базы, а публичные методы `list`, `findById`, `create`, `delete` и их поведение остаются прежними. Обработчики и тесты HTTP замену не заметят.
- Запросы Drizzle похожи на SQL, записанный функциями:
  - `orm.select().from(rooms).where(eq(rooms.id, id))` — `SELECT … WHERE id = $1`;
  - `orm.insert(rooms).values(input).returning()` — `INSERT … RETURNING *`;
  - `orm.delete(rooms).where(…).returning({ id: rooms.id })`;
  - `orm.select({ total: count() }).from(rooms).where(where)` — `count(*)`.
- Условия собираются из функций `eq`, `gte`, `ilike`, `and`. `and()` пропускает `undefined`, поэтому необязательный фильтр пишется прямо так: `and(q ? ilike(…) : undefined, …)`.
- Значения Drizzle всегда передаёт **параметрами**, так что инъекции через них не будет. Но `ilike` всё ещё понимает `%` и `_`, и `escapeLike` по-прежнему нужен.
- Сортировка — тот же whitelist, только значения теперь выражения Drizzle: `['-capacity', [desc(rooms.capacity), asc(rooms.id)]]`. Таблица `ROOM_ORDER` уже готова, остаётся передать её в `.orderBy(...orderBy)`.
- Ошибки Postgres Drizzle заворачивает в `DrizzleQueryError`, а исходная лежит в `cause`. `pgCode()` из `src/errors.ts` смотрит и туда, так что проверка `23505` остаётся прежней.
- Сырой SQL не запрещён. `BookingsRepository` остаётся на `db.query`: keyset-курсор и `json_build_object` на нём читаются проще. Один проект может спокойно совмещать оба подхода. Drizzle и PGlite здесь работают поверх **одной** базы (`createOrm(db)`).

## Небольшой пример
```ts
const where = and(
  query.q ? ilike(rooms.name, `%${escapeLike(query.q)}%`) : undefined,
  query.minCapacity !== undefined ? gte(rooms.capacity, query.minCapacity) : undefined,
);
const items = await this.orm.select().from(rooms).where(where)
  .orderBy(...orderBy).limit(query.limit).offset(query.offset);
```

## Почему это полезно
Запрос, который не совпадает со схемой, теперь не компилируется. Результат типизирован без ручных интерфейсов. Перевести один репозиторий за раз, не трогая остальное приложение, — так ORM внедряют в живые проекты. В S8 тот же Drizzle будет работать внутри NestJS.

## Практика
В `src/rooms.repository.ts` лежит каркас на Drizzle: конструктор получает `Orm`, методы — заглушки, а в комментариях — какой SQL был раньше. `createRepos` уже передаёт ему `createOrm(db)`. Реализуй методы без `db.query` и строк SQL.

## Что должно быть в коде
- [ ] `list`: `and`/`ilike`/`gte`, `count()`, `orderBy` из `ROOM_ORDER`, `limit`/`offset`; неизвестный `sort` → `badRequest` с полем `sort`
- [ ] `findById`, `create` (с `23505` → `conflict`), `delete` через `returning`
- [ ] в файле нет `db.query`, `.exec` и SQL в верхнем регистре

## Правила поведения
- [ ] `create`, `findById`, `delete` ведут себя как раньше
- [ ] занятое имя → `AppError` 409
- [ ] `q` без учёта регистра, `%` и `_` буквально, инъекция — просто текст
- [ ] `minCapacity`, `sort` с `id` при равенстве, `total` до `limit`/`offset`
- [ ] неизвестный `sort` (и `constructor`) → 400
- [ ] HTTP работает поверх нового репозитория
- [ ] в `src/rooms.repository.ts` нет сырого SQL

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 26 «Drizzle ORM», упражнение 2. Ветки: `lesson-topic-26-exercise-02-drizzle-queries` (старт), `answer-topic-26-exercise-02-drizzle-queries` (решение).
