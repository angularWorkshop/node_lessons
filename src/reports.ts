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

export async function listBookings(db: Db, filter: BookingFilter = {}): Promise<BookingRow[]> {
  const { rows } = await db.query<BookingRow>(
    `SELECT b.id, b.title,
            b.starts_at AS "startsAt", b.ends_at AS "endsAt",
            r.id AS "roomId", r.name AS "roomName",
            u.id AS "userId", u.email AS "userEmail"
       FROM bookings b
       JOIN rooms r ON r.id = b.room_id
       JOIN users u ON u.id = b.user_id
      WHERE ($1::int IS NULL OR b.room_id = $1)
        AND ($2::int IS NULL OR b.user_id = $2)
        AND ($3::timestamptz IS NULL OR b.ends_at > $3)
        AND ($4::timestamptz IS NULL OR b.starts_at < $4)
      ORDER BY b.starts_at, b.id`,
    [filter.roomId ?? null, filter.userId ?? null, filter.from ?? null, filter.to ?? null],
  );
  return rows;
}
