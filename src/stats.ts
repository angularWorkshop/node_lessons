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
 * TODO: рейтинг всех комнат по числу броней, начавшихся в [from, to).
 *   - комнаты без броней в периоде тоже в списке, bookings: 0;
 *   - rank() OVER (ORDER BY … DESC): равные делят место, следующее пропускается (1, 2, 2, 4);
 *   - порядок: rank, затем id комнаты.
 */
export async function roomRanking(db: Db, from: Date, to: Date): Promise<RoomRank[]> {
  return [];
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

/**
 * TODO: брони комнаты по порядку начала + конец предыдущей брони того же дня (UTC) и перерыв в минутах.
 * Подсказка: lag(ends_at) OVER (PARTITION BY <день> ORDER BY starts_at, id).
 */
export async function bookingGaps(db: Db, roomId: number): Promise<BookingGap[]> {
  return [];
}
