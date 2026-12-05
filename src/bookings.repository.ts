import type { Db } from './db.ts';
import { badRequest, conflict, notFound, pgCode } from './errors.ts';
import { BOOKING_COLUMNS, type Booking, type BookingWithAttendees, type NewBooking } from './bookings.ts';

/**
 * Ошибки Postgres → ошибки API:
 * 23P01 — нарушено EXCLUDE-ограничение bookings_no_overlap: время уже занято;
 * 23514 — нарушен CHECK, в нашем случае — email участника без «@».
 */
function mapPgError(err: unknown): never {
  if (pgCode(err) === '23P01') throw conflict('Room is already booked for this time', 'BOOKING_OVERLAP');
  if (pgCode(err) === '23514') {
    throw badRequest('Invalid attendees', [{ field: 'attendees', message: 'must be valid email addresses' }]);
  }
  throw err;
}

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
   * Проверка «свободно?» и INSERT — в ОДНОЙ транзакции. PGlite выполняет транзакции строго
   * по очереди, поэтому второй параллельный вызов начнёт проверку, когда первый уже вставил бронь.
   * Внутри — только tx: запрос через this.db ушёл бы мимо транзакции (а в PGlite — повис бы,
   * дожидаясь её конца).
   */
  async create(input: NewBooking): Promise<BookingWithAttendees> {
    // Проверка в коде даёт понятный ответ в обычном случае, а EXCLUDE — гарантию в любом.
    const booking = await this.db.transaction(async (tx) => {
      const room = await tx.query('SELECT id FROM rooms WHERE id = $1', [input.roomId]);
      if (!room.rows[0]) throw notFound(`Room ${input.roomId} not found`);
      const user = await tx.query('SELECT id FROM users WHERE id = $1', [input.userId]);
      if (!user.rows[0]) throw notFound(`User ${input.userId} not found`);

      // Интервалы [a, b) и [c, d) пересекаются, если a < d и c < b. Встык (10:00 после 10:00) — можно.
      const busy = await tx.query(
        'SELECT id FROM bookings WHERE room_id = $1 AND starts_at < $3 AND ends_at > $2 LIMIT 1',
        [input.roomId, input.startsAt, input.endsAt],
      );
      // Исключение внутри transaction() откатывает транзакцию и летит дальше — к обработчику ошибок.
      if (busy.rows[0]) throw conflict('Room is already booked for this time', 'BOOKING_OVERLAP');

      const { rows } = await tx.query<Booking>(
        `INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at) VALUES ($1, $2, $3, $4, $5) RETURNING ${BOOKING_COLUMNS}`,
        [input.roomId, input.userId, input.title, input.startsAt, input.endsAt],
      );
      return rows[0]!;
    }).catch(mapPgError);

    // Участники — после транзакции, отдельными запросами.
    // TODO: если второй email битый, бронь и первый участник уже записаны и остаются в базе.
    const attendees = input.attendees ?? [];
    try {
      for (const email of attendees) {
        await this.db.query('INSERT INTO booking_attendees (booking_id, email) VALUES ($1, $2)', [booking.id, email]);
      }
    } catch (err) {
      mapPgError(err);
    }
    return { ...booking, attendees };
  }

  /**
   * Переносит бронь на другое время. null — такой брони нет.
   * Своей проверки пересечений здесь нет: её делает EXCLUDE-ограничение, а мы переводим 23P01 в 409.
   */
  async reschedule(id: number, times: { startsAt: Date; endsAt: Date }): Promise<Booking | null> {
    const { rows } = await this.db
      .query<Booking>(`UPDATE bookings SET starts_at = $2, ends_at = $3 WHERE id = $1 RETURNING ${BOOKING_COLUMNS}`, [
        id,
        times.startsAt,
        times.endsAt,
      ])
      .catch(mapPgError);
    return rows[0] ?? null;
  }
}
