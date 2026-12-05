import { sql } from 'drizzle-orm';
import { check, integer, pgTable, primaryKey, serial, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

/**
 * Схема базы в коде для Drizzle. Должна совпадать с migrations/*.sql: Drizzle не читает базу,
 * он верит этому описанию — и строит по нему SQL и типы TypeScript.
 * Ключ объекта — имя поля в коде (camelCase), строка в скобках — имя колонки в базе.
 */
export const rooms = pgTable(
  'rooms',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull().unique(),
    capacity: integer('capacity').notNull(),
  },
  (t) => [check('rooms_capacity_check', sql`${t.capacity} > 0`)],
);

/**
 * Пользователи — авторы броней (migrations/002_users_bookings.sql). Пароля пока нет: его добавит S6.
 * Уникальность email без учёта регистра — уникальный индекс по выражению lower(email).
 * enum у text — только для типов TypeScript; в базе роль проверяет CHECK.
 */
export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    email: text('email').notNull(),
    role: text('role', { enum: ['user', 'admin'] }).notNull().default('user'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('users_email_lower_key').on(sql`lower(${t.email})`),
    check('users_email_check', sql`${t.email} LIKE '%_@_%'`),
    check('users_role_check', sql`${t.role} IN ('user', 'admin')`),
  ],
);

/**
 * EXCLUDE-ограничение bookings_no_overlap (migrations/003) Drizzle описывать не умеет —
 * оно живёт только в SQL-миграции. Схеме это не мешает: запросы и типы от него не зависят.
 */
export const bookings = pgTable(
  'bookings',
  {
    id: serial('id').primaryKey(),
    roomId: integer('room_id')
      .notNull()
      .references(() => rooms.id),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id),
    title: text('title').notNull(),
    // withTimezone: true — это timestamptz; без него был бы timestamp без часового пояса
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
  },
  (t) => [check('bookings_check', sql`${t.endsAt} > ${t.startsAt}`)],
);

export const bookingAttendees = pgTable(
  'booking_attendees',
  {
    bookingId: integer('booking_id')
      .notNull()
      .references(() => bookings.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.bookingId, t.email] }),
    check('booking_attendees_email_check', sql`${t.email} LIKE '%_@_%'`),
  ],
);

// Типы строк выводятся из схемы — их не нужно писать руками.
export type RoomRow = typeof rooms.$inferSelect; // { id: number; name: string; capacity: number }
export type NewRoomRow = typeof rooms.$inferInsert; // id необязателен: его выдаст serial
export type UserRow = typeof users.$inferSelect; // role: 'user' | 'admin'
export type BookingRow = typeof bookings.$inferSelect; // startsAt: Date, endsAt: Date
export type NewBookingRow = typeof bookings.$inferInsert;
export type AttendeeRow = typeof bookingAttendees.$inferSelect;
