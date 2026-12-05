import { sql } from 'drizzle-orm';
import { check, integer, pgTable, serial, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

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

// TODO: опиши bookings так же, как в migrations/002_users_bookings.sql: с автором user_id → users(id) и CHECK ends_at > starts_at.
export const bookings = pgTable('bookings', {
  id: serial('id').primaryKey(),
});

// TODO: опиши booking_attendees как в migrations/004_booking_attendees.sql.
export const bookingAttendees = pgTable('booking_attendees', {});

// Типы строк выводятся из схемы — их не нужно писать руками.
export type RoomRow = typeof rooms.$inferSelect; // { id: number; name: string; capacity: number }
export type NewRoomRow = typeof rooms.$inferInsert; // id необязателен: его выдаст serial
export type UserRow = typeof users.$inferSelect; // role: 'user' | 'admin'
