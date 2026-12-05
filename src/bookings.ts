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

/** «Мои брони»: все брони пользователя по времени. Запрос менять не нужно — нужен индекс (migrations/005). */
export function userBookingsQuery(userId: number): Query {
  return {
    sql: `SELECT ${COLUMNS} FROM bookings WHERE user_id = $1 ORDER BY starts_at, id`,
    params: [userId],
  };
}

/**
 * Брони, начавшиеся в день `day` ('YYYY-MM-DD', UTC).
 * TODO: запрос верный, но индекс по starts_at он использовать не сможет: колонка спрятана внутри выражения.
 *       Перепиши условие на диапазон: starts_at >= <начало дня> AND starts_at < <начало следующего дня>.
 */
export function bookingsOnDayQuery(day: string): Query {
  return {
    sql: `SELECT ${COLUMNS} FROM bookings WHERE (starts_at AT TIME ZONE 'UTC')::date = $1::date ORDER BY starts_at, id`,
    params: [day],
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
