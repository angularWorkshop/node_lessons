# Drizzle: схема базы в коде

## Что здесь важно понять
- **Drizzle** — тонкий ORM для TypeScript. Он не прячет SQL, а даёт его типизированную версию: `select().from(rooms).where(eq(rooms.id, 1))`. Ты уже знаешь, какой запрос получится, и Drizzle делает ровно его.
- Всё начинается со **схемы в коде**: `pgTable('rooms', { … })`. Это описание таблиц, по которому Drizzle строит SQL и выводит типы. Базу он не читает, а верит описанию. Если схема разошлась с базой, ошибка всплывёт только на запросе.
- Ключ объекта — имя поля в коде, строка в скобках — колонка в базе: `roomId: integer('room_id')`. Так в коде будет `camelCase`, а в базе `snake_case`, без `AS "roomId"` в каждом запросе.
- Типы колонок: `serial`, `integer`, `text`, `timestamp(…, { withTimezone: true })` — это `timestamptz`, без опции был бы `timestamp` без пояса. Модификаторы: `.notNull()`, `.unique()`, `.primaryKey()`, `.references(() => rooms.id, { onDelete: 'cascade' })`.
- Составной ключ и `CHECK` описываются в третьем аргументе: `(t) => [primaryKey({ columns: [t.bookingId, t.email] }), check(…)]`.
- **Типы выводятся из схемы**: `typeof bookings.$inferSelect` — строка из базы (`startsAt: Date`), `$inferInsert` — что передать в `insert` (`id` необязателен). Руками интерфейсы строк больше не пишутся.
- Не всё в Postgres описывается схемой Drizzle. `EXCLUDE` из topic-24 он не умеет — это ограничение остаётся в SQL-миграции. Запросам и типам это не мешает.
- В этом упражнении база по-прежнему создаётся твоими миграциями из `migrations/`, а схема Drizzle должна им соответствовать. Миграции из схемы появятся в третьем упражнении этой темы.

## Небольшой пример
```ts
export const bookings = pgTable('bookings', {
  id: serial('id').primaryKey(),
  roomId: integer('room_id').notNull().references(() => rooms.id),
  startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
});

export type BookingRow = typeof bookings.$inferSelect;

const orm = drizzle(db, { schema });
const rows = await orm.select().from(bookings); // BookingRow[]
```

## Почему это полезно
Опечатка в имени колонки или забытый `AS` в сыром SQL видны только в рантайме. Со схемой их ловит `tsc`: поле `startAt` просто не скомпилируется. Типы ответов больше не дублируют таблицу руками. И ты по-прежнему понимаешь, какой SQL уходит в базу, — Drizzle выбран за это (в отличие от Prisma, которой ещё и нужен нативный движок).

## Практика
В `src/schema.ts` таблицы `rooms` и `users` описаны как образец (у `users` — уникальный индекс по выражению `lower(email)` через ``uniqueIndex(...).on(sql`lower(...)`)``). Опиши `bookings` и `bookingAttendees` по `migrations/002_users_bookings.sql` и `004_booking_attendees.sql` и выведи типы строк. Тесты сверяют схему с настоящей базой через `information_schema` и делают запросы через Drizzle.

## Что должно быть в коде
- [ ] `bookings`: `id`, `roomId`, `userId`, `title`, `startsAt`, `endsAt` с правильными колонками, `notNull`, `timestamptz` и FK на `rooms` и `users`
- [ ] `bookingAttendees`: `bookingId` (FK с `onDelete: 'cascade'`), `email`, составной первичный ключ
- [ ] типы `BookingRow`, `NewBookingRow` через `$inferSelect`/`$inferInsert`

## Правила поведения
- [ ] экспортированы `rooms`, `bookings`, `bookingAttendees` с правильными именами таблиц
- [ ] имена колонок совпадают с базой
- [ ] `NOT NULL` и типы совпадают с базой
- [ ] FK: `bookings → rooms`, `booking_attendees → bookings` с `ON DELETE CASCADE`
- [ ] первичный ключ `booking_attendees` — `(booking_id, email)`
- [ ] `select` отдаёт camelCase-поля и `Date`
- [ ] `insert … returning` для участника работает

Тесты запускаются автоматически после загрузки StackBlitz (команда `npm test`). Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 26 «Drizzle ORM», упражнение 1. Ветки: `lesson-topic-26-exercise-01-drizzle-schema` (старт), `answer-topic-26-exercise-01-drizzle-schema` (решение).
