import { and, eq, gt, lt } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import Type, { type Static } from 'typebox';
import type { Db } from './db.ts';
import { AppError, notFound } from './errors.ts';
import type { JobQueue } from './jobs.ts';
import { reminderKey, scheduleReminder } from './reminders.ts';
import { IdParams } from './rooms.ts';
import { bookings, rooms } from './schema.ts';

export const Booking = Type.Object({
  id: Type.Integer(),
  roomId: Type.Integer(),
  title: Type.String(),
  startsAt: Type.String({ format: 'date-time' }),
  endsAt: Type.String({ format: 'date-time' }),
});
export const BookingInput = Type.Object(
  {
    roomId: Type.Integer({ minimum: 1 }),
    title: Type.String({ minLength: 1, maxLength: 200 }),
    startsAt: Type.String({ format: 'date-time' }),
    endsAt: Type.String({ format: 'date-time' }),
  },
  { additionalProperties: false },
);
type BookingInput = Static<typeof BookingInput>;
type BookingRow = typeof bookings.$inferSelect;

export const toBookingDto = (b: BookingRow) => ({
  id: b.id,
  roomId: b.roomId,
  title: b.title,
  startsAt: b.startsAt.toISOString(),
  endsAt: b.endsAt.toISOString(),
});

/** Брони: создание без пересечений (проверка и вставка в одной транзакции), чтение, отмена. */
export async function bookingsRoutes(app: FastifyInstance, { db, jobs }: { db: Db; jobs: JobQueue }): Promise<void> {
  app.post<{ Body: BookingInput }>(
    '/bookings',
    { schema: { body: BookingInput, response: { 201: Booking } } },
    async (request, reply) => {
      const { roomId, title } = request.body;
      const startsAt = new Date(request.body.startsAt);
      const endsAt = new Date(request.body.endsAt);
      if (endsAt <= startsAt) {
        throw new AppError(400, 'VALIDATION', 'endsAt must be after startsAt', [{ field: 'endsAt', message: 'must be after startsAt' }]);
      }
      const booking = await db.transaction(async (tx) => {
        const [room] = await tx.select({ id: rooms.id }).from(rooms).where(eq(rooms.id, roomId));
        if (!room) throw notFound('Room', roomId);
        const overlap = await tx
          .select({ id: bookings.id })
          .from(bookings)
          .where(and(eq(bookings.roomId, roomId), lt(bookings.startsAt, endsAt), gt(bookings.endsAt, startsAt)));
        if (overlap.length) throw new AppError(409, 'BOOKING_OVERLAP', 'Room is already booked for this time');
        const [created] = await tx.insert(bookings).values({ roomId, title, startsAt, endsAt }).returning();
        return created;
      });
      const dto = toBookingDto(booking);
      // Напоминание — фоновая задача: ответ клиенту не ждёт ни её, ни почтовый сервер.
      scheduleReminder(jobs, { bookingId: dto.id, roomId: dto.roomId, title: dto.title, startsAt: dto.startsAt });
      return reply.code(201).header('location', `/bookings/${booking.id}`).send(dto);
    },
  );

  app.get<{ Params: Static<typeof IdParams> }>(
    '/bookings/:id',
    { schema: { params: IdParams, response: { 200: Booking } } },
    async (request) => {
      const [booking] = await db.select().from(bookings).where(eq(bookings.id, request.params.id));
      if (!booking) throw notFound('Booking', request.params.id);
      return toBookingDto(booking);
    },
  );

  app.delete<{ Params: Static<typeof IdParams> }>(
    '/bookings/:id',
    { schema: { params: IdParams } },
    async (request, reply) => {
      const deleted = await db.delete(bookings).where(eq(bookings.id, request.params.id)).returning({ id: bookings.id });
      if (!deleted.length) throw notFound('Booking', request.params.id);
      jobs.cancelByKey(reminderKey(request.params.id));
      return reply.code(204).send();
    },
  );
}
