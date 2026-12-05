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

export interface RoomRow {
  id: number;
  name: string;
  capacity: number;
}

/**
 * Комнаты, которые ни разу не бронировали. LEFT JOIN оставляет комнату даже без пары,
 * подставляя NULL в колонки броней; по этим NULL и отбираем.
 */
export async function roomsNeverBooked(db: Db): Promise<RoomRow[]> {
  const { rows } = await db.query<RoomRow>(
    `SELECT r.id, r.name, r.capacity
       FROM rooms r
       LEFT JOIN bookings b ON b.room_id = r.id
      WHERE b.id IS NULL
      ORDER BY r.id`,
  );
  return rows;
}

/**
 * Комнаты, свободные на всём периоде [from, to), вместимостью от minCapacity.
 * NOT EXISTS: «нет ни одной брони этой комнаты, пересекающей период». Дублей не бывает,
 * сколько бы броней ни было у комнаты.
 */
export async function freeRooms(db: Db, from: Date, to: Date, minCapacity = 1): Promise<RoomRow[]> {
  const { rows } = await db.query<RoomRow>(
    `SELECT r.id, r.name, r.capacity
       FROM rooms r
      WHERE r.capacity >= $3
        AND NOT EXISTS (
              SELECT 1
                FROM bookings b
               WHERE b.room_id = r.id
                 AND b.starts_at < $2
                 AND b.ends_at > $1
            )
      ORDER BY r.id`,
    [from, to, minCapacity],
  );
  return rows;
}
