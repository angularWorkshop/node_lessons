export interface Booking {
  id: number;
  roomId: number;
  userId: number;
  title: string;
  startsAt: Date;
  endsAt: Date;
}

/** Новая бронь: участники — список email, хранится в booking_attendees. */
export type NewBooking = Omit<Booking, 'id'> & { attendees?: string[] };

export type BookingWithAttendees = Booking & { attendees: string[] };

/** Бронь в списке: с комнатой, чтобы клиенту не ходить за ней отдельно. */
export type BookingListItem = Booking & { room: { id: number; name: string } };

/** Тело POST /bookings: даты — строки ISO 8601, в Date их переводит обработчик. */
export interface BookingBody {
  roomId: number;
  userId: number;
  title: string;
  startsAt: string;
  endsAt: string;
  attendees?: string[];
}

export const bookingBodySchema = {
  type: 'object',
  required: ['roomId', 'userId', 'title', 'startsAt', 'endsAt'],
  additionalProperties: false,
  properties: {
    roomId: { type: 'integer', minimum: 1 },
    // Авторизации в S5 ещё нет, поэтому автора брони клиент передаёт сам. В S6 он придёт из токена.
    userId: { type: 'integer', minimum: 1 },
    title: { type: 'string', minLength: 1, maxLength: 200 },
    startsAt: { type: 'string', format: 'date-time' },
    endsAt: { type: 'string', format: 'date-time' },
    // Формат email здесь нарочно не проверяем: его проверит CHECK в базе — так видно откат транзакции.
    attendees: { type: 'array', maxItems: 10, uniqueItems: true, items: { type: 'string', minLength: 1, maxLength: 200 } },
  },
} as const;

/** Тело PATCH /bookings/:id — перенос брони на другое время. */
export interface RescheduleBody {
  startsAt: string;
  endsAt: string;
}

export const rescheduleBodySchema = {
  type: 'object',
  required: ['startsAt', 'endsAt'],
  additionalProperties: false,
  properties: {
    startsAt: { type: 'string', format: 'date-time' },
    endsAt: { type: 'string', format: 'date-time' },
  },
} as const;

/** Список броней: курсорная (keyset) пагинация. cursor — nextCursor из предыдущей страницы. */
export interface BookingsQuery {
  roomId?: number;
  limit: number;
  cursor?: string;
}

export const bookingsQuerySchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    roomId: { type: 'integer', minimum: 1 },
    limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
    cursor: { type: 'string', minLength: 1, maxLength: 200 },
  },
} as const;

/** Страница по курсору: total нет — его подсчёт снова прошёл бы по всей таблице. */
export interface CursorPage<T> {
  items: T[];
  limit: number;
  nextCursor: string | null;
}

/** Колонки брони в camelCase — так их отдаёт API. */
export const BOOKING_COLUMNS = 'id, room_id AS "roomId", user_id AS "userId", title, starts_at AS "startsAt", ends_at AS "endsAt"';
