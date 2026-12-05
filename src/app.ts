import Fastify, { type FastifyInstance } from 'fastify';
import type { BookingsRepository } from './bookings.repository.ts';
import {
  bookingBodySchema,
  bookingsQuerySchema,
  rescheduleBodySchema,
  type BookingBody,
  type BookingsQuery,
  type RescheduleBody,
} from './bookings.ts';
import { decodeCursor } from './cursor.ts';
import { badRequest, notFound, registerErrorHandler } from './errors.ts';
import type { RoomsRepo } from './rooms.repository.ts';
import { roomsQuerySchema, type NewRoom, type RoomsQuery } from './rooms.ts';

const idParams = {
  type: 'object',
  required: ['id'],
  properties: { id: { type: 'integer', minimum: 1 } },
} as const;

const roomBody = {
  type: 'object',
  required: ['name', 'capacity'],
  additionalProperties: false,
  properties: {
    name: { type: 'string', minLength: 1, maxLength: 100 },
    capacity: { type: 'integer', minimum: 1, maximum: 1000 },
  },
} as const;

/** Даты из тела запроса; конец должен быть позже начала. */
function parseTimes(body: { startsAt: string; endsAt: string }) {
  const startsAt = new Date(body.startsAt);
  const endsAt = new Date(body.endsAt);
  if (endsAt <= startsAt) {
    throw badRequest('Invalid body', [{ field: 'endsAt', message: 'must be after startsAt' }]);
  }
  return { startsAt, endsAt };
}

/** Всё, от чего зависит приложение. Кто собирает — тот и решает, настоящее оно или подделка. */
export interface AppDeps {
  roomsRepo: RoomsRepo;
  bookingsRepo: Pick<BookingsRepository, 'list' | 'create' | 'reschedule'>;
}

/**
 * Фабрика приложения: собирает Fastify-инстанс, но НЕ слушает порт.
 * Зависимости приходят снаружи (server.ts — настоящие, тесты — какие нужно):
 * приложение не знает ни про PGlite, ни про то, откуда взялся репозиторий.
 */
export function buildApp(deps: AppDeps, options: { logger?: boolean } = {}): FastifyInstance {
  const app = Fastify({ logger: options.logger ?? false });
  registerErrorHandler(app);
  const rooms = deps.roomsRepo;

  app.get('/health', async () => ({ status: 'ok' }));

  app.get<{ Querystring: RoomsQuery }>('/rooms', { schema: { querystring: roomsQuerySchema } }, async (request) =>
    rooms.list(request.query),
  );

  app.get<{ Params: { id: number } }>('/rooms/:id', { schema: { params: idParams } }, async (request) => {
    const room = await rooms.findById(request.params.id);
    if (!room) throw notFound(`Room ${request.params.id} not found`);
    return room;
  });

  app.post<{ Body: NewRoom }>('/rooms', { schema: { body: roomBody } }, async (request, reply) => {
    const room = await rooms.create(request.body);
    return reply.code(201).header('location', `/rooms/${room.id}`).send(room);
  });

  app.delete<{ Params: { id: number } }>('/rooms/:id', { schema: { params: idParams } }, async (request, reply) => {
    if (!(await rooms.delete(request.params.id))) throw notFound(`Room ${request.params.id} not found`);
    return reply.code(204).send();
  });

  app.get<{ Querystring: BookingsQuery }>('/bookings', { schema: { querystring: bookingsQuerySchema } }, async (request) => {
    const { roomId, limit, cursor } = request.query;
    const after = cursor === undefined ? undefined : decodeCursor(cursor);
    if (after === null) throw badRequest('Invalid query parameters', [{ field: 'cursor', message: 'is not a valid cursor' }]);
    const page = await deps.bookingsRepo.list({ roomId, limit, after });

    // Карточке брони в списке нужно имя комнаты.
    // TODO: это N+1 — один запрос за страницей и ещё по запросу на КАЖДУЮ бронь.
    const items = [];
    for (const booking of page.items) {
      const room = await deps.roomsRepo.findById(booking.roomId);
      items.push({ ...booking, room: room && { id: room.id, name: room.name } });
    }
    return { ...page, items };
  });

  app.post<{ Body: BookingBody }>('/bookings', { schema: { body: bookingBodySchema } }, async (request, reply) => {
    const { startsAt, endsAt } = parseTimes(request.body);
    const { roomId, userId, title, attendees } = request.body;
    const booking = await deps.bookingsRepo.create({ roomId, userId, title, startsAt, endsAt, attendees });
    return reply.code(201).header('location', `/bookings/${booking.id}`).send(booking);
  });

  app.patch<{ Params: { id: number }; Body: RescheduleBody }>(
    '/bookings/:id',
    { schema: { params: idParams, body: rescheduleBodySchema } },
    async (request) => {
      const booking = await deps.bookingsRepo.reschedule(request.params.id, parseTimes(request.body));
      if (!booking) throw notFound(`Booking ${request.params.id} not found`);
      return booking;
    },
  );

  return app;
}
