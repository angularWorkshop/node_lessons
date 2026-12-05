import type { Db } from './db.ts';
import { badRequest, conflict, notFound, pgCode } from './errors.ts';
import { BOOKING_COLUMNS, type Booking, type BookingListItem, type BookingWithAttendees, type CursorPage, type NewBooking } from './bookings.ts';
import { encodeCursor, type BookingCursor } from './cursor.ts';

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

  /**
   * Страница броней (опционально — одной комнаты) по времени начала, затем по id.
   * Keyset: «дай следующие limit строк после (startsAt, id) последней показанной».
   * Индекс сразу прыгает к нужному месту — не важно, какая это страница по счёту, —
   * а новые брони «выше» курсора не сдвигают следующую страницу.
   * Берём limit + 1 строку: если пришла лишняя, следующая страница есть.
   * Комната — тем же запросом через JOIN: один запрос на страницу, сколько бы броней в ней ни было.
   * Колонки с префиксом b./r.: id есть в обеих таблицах.
   */
  async list(query: { roomId?: number; limit: number; after?: BookingCursor }): Promise<CursorPage<BookingListItem>> {
    const { rows } = await this.db.query<BookingListItem>(
      `SELECT b.id, b.room_id AS "roomId", b.user_id AS "userId", b.title, b.starts_at AS "startsAt", b.ends_at AS "endsAt",
              json_build_object('id', r.id, 'name', r.name) AS room
       FROM bookings b
       JOIN rooms r ON r.id = b.room_id
       WHERE ($1::int IS NULL OR b.room_id = $1)
         AND ($2::timestamptz IS NULL OR (b.starts_at, b.id) > ($2::timestamptz, $3::int))
       ORDER BY b.starts_at, b.id
       LIMIT $4`,
      [query.roomId ?? null, query.after?.startsAt ?? null, query.after?.id ?? null, query.limit + 1],
    );
    const items = rows.slice(0, query.limit);
    const last = items.at(-1);
    return { items, limit: query.limit, nextCursor: rows.length > query.limit && last ? encodeCursor(last) : null };
  }

  /**
   * Создаёт бронь с участниками, если комната есть и свободна.
   * Проверка «свободно?», бронь и участники — в ОДНОЙ транзакции: любая ошибка внутри
   * (битый email, конфликт, наш throw) откатывает всё, что успели записать.
   * PGlite выполняет транзакции строго по очереди, поэтому второй параллельный вызов
   * начнёт проверку, когда первый уже вставил бронь.
   * Внутри — только tx: запрос через this.db ушёл бы мимо транзакции (а в PGlite — повис бы,
   * дожидаясь её конца).
   */
  async create(input: NewBooking): Promise<BookingWithAttendees> {
    // Проверка в коде даёт понятный ответ в обычном случае, а EXCLUDE — гарантию в любом.
    return this.db.transaction(async (tx) => {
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
      const booking = rows[0]!;

      // Участники — тем же tx. Упадёт второй email — откатятся и первый, и сама бронь.
      const attendees = input.attendees ?? [];
      for (const email of attendees) {
        await tx.query('INSERT INTO booking_attendees (booking_id, email) VALUES ($1, $2)', [booking.id, email]);
      }
      return { ...booking, attendees };
    }).catch(mapPgError);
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
