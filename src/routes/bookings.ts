import { and, asc, eq, gt, lt, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { currentUser } from '../auth/guard.ts';
import { decodeTimeCursor, encodeCursor } from '../cursor.ts';
import { pgCode, type Db } from '../db/client.ts';
import { bookings, rooms } from '../db/schema.ts';
import { badRequest, conflict, forbidden, notFound } from '../errors.ts';
import { bearer, idParams, pageQuery } from './schemas.ts';

const bookingSchema = {
  type: 'object',
  properties: {
    id: { type: 'integer' },
    roomId: { type: 'integer' },
    userId: { type: 'integer' },
    title: { type: 'string' },
    startsAt: { type: 'string', format: 'date-time' },
    endsAt: { type: 'string', format: 'date-time' },
  },
} as const;

interface BookingBody {
  roomId: number;
  title: string;
  startsAt: string;
  endsAt: string;
}

interface ListQuery {
  roomId?: number;
  from?: string;
  to?: string;
  limit: number;
  cursor?: string;
}

export function bookingRoutes(app: FastifyInstance, db: Db): void {
  app.get<{ Querystring: ListQuery }>(
    '/bookings',
    {
      schema: {
        tags: ['bookings'],
        security: bearer,
        querystring: {
          type: 'object',
          additionalProperties: false,
          properties: {
            roomId: { type: 'integer', minimum: 1 },
            from: { type: 'string', format: 'date-time' },
            to: { type: 'string', format: 'date-time' },
            ...pageQuery,
          },
        },
        response: { 200: { type: 'object', properties: { items: { type: 'array', items: bookingSchema }, nextCursor: { type: ['string', 'null'] } } } },
      },
    },
    async (request) => {
      const { roomId, from, to, limit, cursor } = request.query;
      const where: SQL[] = [];
      if (roomId !== undefined) where.push(eq(bookings.roomId, roomId));
      // Окно [from, to): бронь попадает, если пересекается с ним.
      if (from) where.push(gt(bookings.endsAt, new Date(from)));
      if (to) where.push(lt(bookings.startsAt, new Date(to)));
      if (cursor) {
        const c = decodeTimeCursor(cursor);
        // Keyset по составному ключу: сравнение кортежей (starts_at, id) > (:t, :id).
        where.push(sql`(${bookings.startsAt}, ${bookings.id}) > (${c.startsAt}::timestamptz, ${c.id}::integer)`);
      }
      const rows = await db
        .select()
        .from(bookings)
        .where(and(...where))
        .orderBy(asc(bookings.startsAt), asc(bookings.id))
        .limit(limit + 1);
      const items = rows.slice(0, limit);
      const last = items.at(-1);
      return { items, nextCursor: rows.length > limit && last ? encodeCursor([last.startsAt.toISOString(), last.id]) : null };
    },
  );

  app.get<{ Params: { id: number } }>(
    '/bookings/:id',
    { schema: { tags: ['bookings'], security: bearer, params: idParams, response: { 200: bookingSchema } } },
    async (request) => {
      const [booking] = await db.select().from(bookings).where(eq(bookings.id, request.params.id));
      if (!booking) throw notFound(`Бронь ${request.params.id} не найдена`);
      return booking;
    },
  );

  app.post<{ Body: BookingBody }>(
    '/bookings',
    {
      schema: {
        tags: ['bookings'],
        security: bearer,
        body: {
          type: 'object',
          required: ['roomId', 'title', 'startsAt', 'endsAt'],
          additionalProperties: false,
          properties: {
            roomId: { type: 'integer', minimum: 1 },
            title: { type: 'string', minLength: 1, maxLength: 200 },
            startsAt: { type: 'string', format: 'date-time' },
            endsAt: { type: 'string', format: 'date-time' },
          },
        },
        response: { 201: bookingSchema },
      },
    },
    async (request, reply) => {
      const user = currentUser(request);
      const startsAt = new Date(request.body.startsAt);
      const endsAt = new Date(request.body.endsAt);
      if (endsAt <= startsAt) throw badRequest('Бронь должна заканчиваться позже, чем начинается', [{ field: 'endsAt', message: 'must be after startsAt' }]);

      // Проверка комнаты и вставка — в одной транзакции; от пересечений защищает EXCLUDE в базе:
      // параллельные запросы не проскочат между SELECT и INSERT (код 23P01 → 409).
      const booking = await db
        .transaction(async (tx) => {
          const [room] = await tx.select({ id: rooms.id }).from(rooms).where(eq(rooms.id, request.body.roomId));
          if (!room) throw notFound(`Комната ${request.body.roomId} не найдена`);
          const [created] = await tx
            .insert(bookings)
            .values({ roomId: room.id, userId: user.id, title: request.body.title, startsAt, endsAt })
            .returning();
          return created!;
        })
        .catch((err: unknown) => {
          if (pgCode(err) === '23P01') throw conflict('Комната на это время уже занята');
          if (pgCode(err) === '23503') throw notFound(`Комната ${request.body.roomId} не найдена`);
          throw err;
        });
      return reply.code(201).send(booking);
    },
  );

  app.delete<{ Params: { id: number } }>(
    '/bookings/:id',
    { schema: { tags: ['bookings'], security: bearer, params: idParams } },
    async (request, reply) => {
      const user = currentUser(request);
      const [booking] = await db.select().from(bookings).where(eq(bookings.id, request.params.id));
      if (!booking) throw notFound(`Бронь ${request.params.id} не найдена`);
      if (booking.userId !== user.id && user.role !== 'admin') throw forbidden('Отменить бронь может только автор или админ');
      await db.delete(bookings).where(eq(bookings.id, booking.id));
      return reply.code(204).send();
    },
  );
}
