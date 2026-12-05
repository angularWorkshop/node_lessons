import { and, asc, eq, gt, lt } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { authenticate } from '../auth/hook.ts';
import type { Db } from '../db/db.ts';
import { bookings, rooms, users } from '../db/schema.ts';
import { AppError } from '../errors.ts';

interface CreateBookingBody {
  roomId: number;
  userId: number;
  title: string;
  startsAt: string;
  endsAt: string;
}

// TODO (тема 29, упражнение 3): владелец брони.
//  - POST /bookings: userId из тела убрать (прислали — 400 от схемы), автор = request.user.id;
//    проверка «пользователь существует» больше не нужна;
//  - GET /bookings/mine (с authenticate): только брони текущего пользователя;
//  - DELETE /bookings/:id: нет брони → 404; не автор и не admin → 403 FORBIDDEN
//    «Отменить бронь может только автор или админ»; иначе 204.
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

  app.post<{ Body: CreateBookingBody }>(
    '/bookings',
    {
      onRequest: authenticate,
      schema: {
        body: {
          type: 'object',
          required: ['roomId', 'userId', 'title', 'startsAt', 'endsAt'],
          additionalProperties: false,
          properties: {
            roomId: { type: 'integer', minimum: 1 },
            // Пока аутентификации нет, автор брони приходит в теле. В теме 29 это исправим.
            userId: { type: 'integer', minimum: 1 },
            title: { type: 'string', minLength: 1, maxLength: 200 },
            startsAt: { type: 'string', format: 'date-time' },
            endsAt: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
    async (request, reply) => {
      const { roomId, userId, title } = request.body;
      const startsAt = new Date(request.body.startsAt);
      const endsAt = new Date(request.body.endsAt);
      if (endsAt <= startsAt) {
        throw new AppError(400, 'VALIDATION', 'Некорректные данные', [{ field: 'endsAt', message: 'должен быть позже startsAt' }]);
      }

      // Проверка «свободно» и вставка — в одной транзакции (тема 24): параллельные брони не пролезут.
      const booking = await db.transaction(async (tx) => {
        const [room] = await tx.select({ id: rooms.id }).from(rooms).where(eq(rooms.id, roomId));
        if (!room) throw new AppError(404, 'NOT_FOUND', `Комната ${roomId} не найдена`);
        const [user] = await tx.select({ id: users.id }).from(users).where(eq(users.id, userId));
        if (!user) throw new AppError(404, 'NOT_FOUND', `Пользователь ${userId} не найден`);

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
      const deleted = await db.delete(bookings).where(eq(bookings.id, request.params.id)).returning({ id: bookings.id });
      if (!deleted.length) throw new AppError(404, 'NOT_FOUND', `Бронь ${request.params.id} не найдена`);
      return reply.code(204).send();
    },
  );
}
