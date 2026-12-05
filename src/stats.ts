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
 * TODO: загрузка комнат по дням одним запросом.
 *   - брони, начавшиеся в [from, to);
 *   - группировка по дню начала в UTC (строка 'YYYY-MM-DD') и комнате;
 *   - bookings — число броней, minutes — суммарная длительность в минутах (оба — number, не string!);
 *   - только группы, где броней не меньше minBookings (по умолчанию 1);
 *   - порядок: день, затем id комнаты.
 */
export async function dailyLoad(db: Db, from: Date, to: Date, options: { minBookings?: number } = {}): Promise<DayLoad[]> {
  return [];
}
