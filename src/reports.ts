import type { Db } from './db.ts';

/** Бронь вместе с названием комнаты и email автора — то, что показывает список броней в UI. */
export interface BookingRow {
  id: number;
  title: string;
  startsAt: Date;
  endsAt: Date;
  roomId: number;
  roomName: string;
  userId: number;
  userEmail: string;
}

export interface BookingFilter {
  roomId?: number;
  userId?: number;
  /** Брони, которые пересекают период [from, to). Любую границу можно опустить. */
  from?: Date;
  to?: Date;
}

/**
 * TODO: присоедини rooms и users через JOIN, добавь roomName и userEmail (псевдонимы в кавычках — camelCase).
 * TODO: фильтры roomId, userId и период [from, to): бронь попадает, если пересекает его.
 * TODO: порядок — по началу брони, при равенстве по id.
 */
export async function listBookings(db: Db, filter: BookingFilter = {}): Promise<BookingRow[]> {
  const { rows } = await db.query<BookingRow>(
    `SELECT id, title, starts_at AS "startsAt", ends_at AS "endsAt", room_id AS "roomId", user_id AS "userId"
       FROM bookings
      ORDER BY id`,
  );
  return rows;
}
