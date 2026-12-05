import type { Db } from './db.ts';

export interface Booking {
  id: number;
  roomId: number;
  userId: number;
  title: string;
  startsAt: Date;
  endsAt: Date;
}

export interface Query {
  sql: string;
  params: unknown[];
}

const COLUMNS = `id, room_id AS "roomId", user_id AS "userId", title, starts_at AS "startsAt", ends_at AS "endsAt"`;

/** «Мои брони»: все брони пользователя по времени. Нужен индекс с ведущей колонкой user_id. */
export function userBookingsQuery(userId: number): Query {
  return {
    sql: `SELECT ${COLUMNS} FROM bookings WHERE user_id = $1 ORDER BY starts_at, id`,
    params: [userId],
  };
}

/**
 * Брони, начавшиеся в день `day` ('YYYY-MM-DD', UTC).
 * Колонку сравниваем «как есть» с границами дня: starts_at >= начало AND starts_at < начало следующего.
 * Выражение над колонкой ((starts_at AT TIME ZONE 'UTC')::date = $1) обычный индекс по starts_at не использует.
 */
export function bookingsOnDayQuery(day: string): Query {
  const from = new Date(`${day}T00:00:00Z`);
  const to = new Date(from.getTime() + 24 * 60 * 60 * 1000);
  return {
    sql: `SELECT ${COLUMNS} FROM bookings WHERE starts_at >= $1 AND starts_at < $2 ORDER BY starts_at, id`,
    params: [from, to],
  };
}

export async function userBookings(db: Db, userId: number): Promise<Booking[]> {
  const { sql, params } = userBookingsQuery(userId);
  return (await db.query<Booking>(sql, params)).rows;
}

export async function bookingsOnDay(db: Db, day: string): Promise<Booking[]> {
  const { sql, params } = bookingsOnDayQuery(day);
  return (await db.query<Booking>(sql, params)).rows;
}
