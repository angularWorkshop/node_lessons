import type { Db } from './db.ts';

/** Загрузка одной комнаты за один день (UTC). */
export interface DayLoad {
  /** 'YYYY-MM-DD' */
  day: string;
  roomId: number;
  roomName: string;
  bookings: number;
  minutes: number;
}

/**
 * Загрузка комнат по дням: брони, начавшиеся в [from, to), группируются по дню начала (UTC) и комнате.
 * В результат попадают только пары «день + комната», где броней не меньше minBookings.
 */
export async function dailyLoad(db: Db, from: Date, to: Date, options: { minBookings?: number } = {}): Promise<DayLoad[]> {
  const { rows } = await db.query<DayLoad>(
    `SELECT to_char(b.starts_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
            r.id   AS "roomId",
            r.name AS "roomName",
            count(*)::int AS bookings,
            (sum(extract(epoch FROM b.ends_at - b.starts_at)) / 60)::int AS minutes
       FROM bookings b
       JOIN rooms r ON r.id = b.room_id
      WHERE b.starts_at >= $1 AND b.starts_at < $2
      GROUP BY day, r.id, r.name
     HAVING count(*) >= $3
      ORDER BY day, r.id`,
    [from, to, options.minBookings ?? 1],
  );
  return rows;
}

export interface RoomRank {
  roomId: number;
  roomName: string;
  bookings: number;
  rank: number;
}

/**
 * Рейтинг комнат по числу броней, начавшихся в [from, to). Комнаты без броней тоже в рейтинге (0).
 * rank(): равные получают одно место, следующее место пропускается (1, 2, 2, 4).
 * Период — в ON, а не в WHERE: иначе LEFT JOIN выродится в INNER и комнаты с 0 пропадут.
 */
export async function roomRanking(db: Db, from: Date, to: Date): Promise<RoomRank[]> {
  const { rows } = await db.query<RoomRank>(
    `SELECT r.id   AS "roomId",
            r.name AS "roomName",
            count(b.id)::int AS bookings,
            rank() OVER (ORDER BY count(b.id) DESC)::int AS rank
       FROM rooms r
       LEFT JOIN bookings b
              ON b.room_id = r.id AND b.starts_at >= $1 AND b.starts_at < $2
      GROUP BY r.id, r.name
      ORDER BY rank, r.id`,
    [from, to],
  );
  return rows;
}

export interface BookingGap {
  id: number;
  title: string;
  startsAt: Date;
  endsAt: Date;
  /** Конец предыдущей брони этой комнаты в тот же день (UTC) или null для первой. */
  prevEndsAt: Date | null;
  /** Перерыв перед бронью в минутах или null для первой брони дня. */
  gapMinutes: number | null;
}

/** Брони комнаты по порядку с перерывом от предыдущей брони того же дня — lag() по окну дня. */
export async function bookingGaps(db: Db, roomId: number): Promise<BookingGap[]> {
  const { rows } = await db.query<BookingGap>(
    `SELECT id, title, "startsAt", "endsAt", "prevEndsAt",
            (extract(epoch FROM "startsAt" - "prevEndsAt") / 60)::int AS "gapMinutes"
       FROM (
             SELECT id, title,
                    starts_at AS "startsAt",
                    ends_at   AS "endsAt",
                    lag(ends_at) OVER (
                      PARTITION BY (starts_at AT TIME ZONE 'UTC')::date
                      ORDER BY starts_at, id
                    ) AS "prevEndsAt"
               FROM bookings
              WHERE room_id = $1
            ) t
      ORDER BY "startsAt", id`,
    [roomId],
  );
  return rows;
}
