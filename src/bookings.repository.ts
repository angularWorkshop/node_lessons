import type { Db } from './db.ts';
import { conflict, notFound } from './errors.ts';
import { BOOKING_COLUMNS, type Booking, type NewBooking } from './bookings.ts';

/** Репозиторий броней: SQL про bookings живёт здесь. */
export class BookingsRepository {
  constructor(private readonly db: Db) {}

  /** Брони (опционально — одной комнаты) по времени начала. */
  async list(filter: { roomId?: number } = {}): Promise<Booking[]> {
    const { rows } = await this.db.query<Booking>(
      `SELECT ${BOOKING_COLUMNS} FROM bookings WHERE ($1::int IS NULL OR room_id = $1) ORDER BY starts_at, id`,
      [filter.roomId ?? null],
    );
    return rows;
  }

  /**
   * Создаёт бронь, если комната есть и свободна.
   * TODO: между проверкой «свободно?» и INSERT есть await — параллельный запрос успевает
   * проверить то же время, и обе брони проходят. Сделай проверку и вставку атомарными.
   */
  async create(input: NewBooking): Promise<Booking> {
    const room = await this.db.query('SELECT id FROM rooms WHERE id = $1', [input.roomId]);
    if (!room.rows[0]) throw notFound(`Room ${input.roomId} not found`);
    const user = await this.db.query('SELECT id FROM users WHERE id = $1', [input.userId]);
    if (!user.rows[0]) throw notFound(`User ${input.userId} not found`);

    // Интервалы [a, b) и [c, d) пересекаются, если a < d и c < b. Встык (10:00 после 10:00) — можно.
    const busy = await this.db.query(
      'SELECT id FROM bookings WHERE room_id = $1 AND starts_at < $3 AND ends_at > $2 LIMIT 1',
      [input.roomId, input.startsAt, input.endsAt],
    );
    if (busy.rows[0]) throw conflict('Room is already booked for this time', 'BOOKING_OVERLAP');

    const { rows } = await this.db.query<Booking>(
      `INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at) VALUES ($1, $2, $3, $4, $5) RETURNING ${BOOKING_COLUMNS}`,
      [input.roomId, input.userId, input.title, input.startsAt, input.endsAt],
    );
    return rows[0]!;
  }
}
