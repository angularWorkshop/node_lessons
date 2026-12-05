import { and, asc, eq, gt, lt } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { authenticate } from '../auth/hook.ts';
import type { Db } from '../db/db.ts';
import { bookings, rooms } from '../db/schema.ts';
import { AppError } from '../errors.ts';

interface CreateBookingBody {
  roomId: number;
  title: string;
  startsAt: string;
  endsAt: string;
}

export async function bookingsRoutes(app: FastifyInstance, { db }: { db: Db }): Promise<void> {
  app.get<{ Querystring: { roomId?: number } }>(
    '/bookings',
    {
      schema: {
        querystring: {
          type: 'object',
          additionalProperties: false,
          properties: { roomId: { type: 'integer', minimum: 1 } },
        },
      },
    },
    async (request) => {
      const { roomId } = request.query;
      return db
        .select()
        .from(bookings)
        .where(roomId ? eq(bookings.roomId, roomId) : undefined)
        .orderBy(asc(bookings.startsAt), asc(bookings.id));
    },
  );

  app.get('/bookings/mine', { onRequest: authenticate }, async (request) =>
    db.select().from(bookings).where(eq(bookings.userId, request.user.id)).orderBy(asc(bookings.startsAt), asc(bookings.id)),
  );

  app.post<{ Body: CreateBookingBody }>(
    '/bookings',
    {
      onRequest: authenticate,
      schema: {
        body: {
          type: 'object',
          required: ['roomId', 'title', 'startsAt', 'endsAt'],
          // userId в теле больше нет: автор брони — тот, чей токен. Прислал userId → 400.
          additionalProperties: false,
          properties: {
            roomId: { type: 'integer', minimum: 1 },
            title: { type: 'string', minLength: 1, maxLength: 200 },
            startsAt: { type: 'string', format: 'date-time' },
            endsAt: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
    async (request, reply) => {
      const { roomId, title } = request.body;
      const userId = request.user.id;
      const startsAt = new Date(request.body.startsAt);
      const endsAt = new Date(request.body.endsAt);
      if (endsAt <= startsAt) {
        throw new AppError(400, 'VALIDATION', 'Некорректные данные', [{ field: 'endsAt', message: 'должен быть позже startsAt' }]);
      }

      // Проверка «свободно» и вставка — в одной транзакции (тема 24): параллельные брони не пролезут.
      const booking = await db.transaction(async (tx) => {
        const [room] = await tx.select({ id: rooms.id }).from(rooms).where(eq(rooms.id, roomId));
        if (!room) throw new AppError(404, 'NOT_FOUND', `Комната ${roomId} не найдена`);

        // Интервалы [a, b) и [c, d) пересекаются, если a < d и c < b.
        const overlapping = await tx
          .select({ id: bookings.id })
          .from(bookings)
          .where(and(eq(bookings.roomId, roomId), lt(bookings.startsAt, endsAt), gt(bookings.endsAt, startsAt)));
        if (overlapping.length) throw new AppError(409, 'BOOKING_OVERLAP', 'Комната на это время уже занята');

        const [created] = await tx.insert(bookings).values({ roomId, userId, title, startsAt, endsAt }).returning();
        return created;
      });
      return reply.code(201).header('location', `/bookings/${booking.id}`).send(booking);
    },
  );

  app.delete<{ Params: { id: number } }>(
    '/bookings/:id',
    { onRequest: authenticate, schema: { params: { type: 'object', required: ['id'], properties: { id: { type: 'integer', minimum: 1 } } } } },
    async (request, reply) => {
      const { id } = request.params;
      const [booking] = await db.select().from(bookings).where(eq(bookings.id, id));
      if (!booking) throw new AppError(404, 'NOT_FOUND', `Бронь ${id} не найдена`);
      // Отменить может автор брони или админ (как в S8).
      if (booking.userId !== request.user.id && request.user.role !== 'admin') {
        throw new AppError(403, 'FORBIDDEN', 'Отменить бронь может только автор или админ');
      }
      await db.delete(bookings).where(eq(bookings.id, id));
      return reply.code(204).send();
    },
  );
}
