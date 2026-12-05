import type { Db } from './db.ts';
import { mapDbError } from './errors.ts';

export interface Booking {
  id: number;
  roomId: number;
  userId: number;
  title: string;
  startsAt: Date;
  endsAt: Date;
}

export interface BookingInput {
  roomId: number;
  userId: number;
  title: string;
  startsAt: Date | string;
  endsAt: Date | string;
}

// snake_case в базе → camelCase в JS: псевдонимы в кавычках сохраняют регистр.
const COLUMNS = `id, room_id AS "roomId", user_id AS "userId", title, starts_at AS "startsAt", ends_at AS "endsAt"`;

/** Создаёт бронь. Пересечение, неверное время и т. п. ловит схема, а mapDbError переводит в AppError. */
export async function createBooking(db: Db, input: BookingInput): Promise<Booking> {
  try {
    const { rows } = await db.query<Booking>(
      `INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING ${COLUMNS}`,
      [input.roomId, input.userId, input.title, input.startsAt, input.endsAt],
    );
    return rows[0];
  } catch (err) {
    throw mapDbError(err);
  }
}
