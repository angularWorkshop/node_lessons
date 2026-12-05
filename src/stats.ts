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
