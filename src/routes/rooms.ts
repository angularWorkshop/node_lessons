import { asc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { authenticate, requireRole } from '../auth/hook.ts';
import type { Db } from '../db/db.ts';
import { rooms } from '../db/schema.ts';
import { AppError, pgErrorCode } from '../errors.ts';

const idParams = {
  type: 'object',
  required: ['id'],
  properties: { id: { type: 'integer', minimum: 1 } },
} as const;

export async function roomsRoutes(app: FastifyInstance, { db }: { db: Db }): Promise<void> {
  app.get('/rooms', async () => db.select().from(rooms).orderBy(asc(rooms.id)));

  app.get<{ Params: { id: number } }>('/rooms/:id', { schema: { params: idParams } }, async (request) => {
    const [room] = await db.select().from(rooms).where(eq(rooms.id, request.params.id));
    if (!room) throw new AppError(404, 'NOT_FOUND', `Комната ${request.params.id} не найдена`);
    return room;
  });

  app.post<{ Body: { name: string; capacity: number } }>(
    '/rooms',
    {
      onRequest: [authenticate, requireRole('admin')],
      schema: {
        body: {
          type: 'object',
          required: ['name', 'capacity'],
          additionalProperties: false,
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 100 },
            capacity: { type: 'integer', minimum: 1, maximum: 1000 },
          },
        },
      },
    },
    async (request, reply) => {
      try {
        const [room] = await db.insert(rooms).values(request.body).returning();
        return reply.code(201).header('location', `/rooms/${room.id}`).send(room);
      } catch (err) {
        if (pgErrorCode(err) === '23505') {
          throw new AppError(409, 'ROOM_NAME_TAKEN', `Комната «${request.body.name}» уже есть`);
        }
        throw err;
      }
    },
  );

  app.delete<{ Params: { id: number } }>('/rooms/:id', { onRequest: [authenticate, requireRole('admin')], schema: { params: idParams } }, async (request, reply) => {
    try {
      const deleted = await db.delete(rooms).where(eq(rooms.id, request.params.id)).returning({ id: rooms.id });
      if (!deleted.length) throw new AppError(404, 'NOT_FOUND', `Комната ${request.params.id} не найдена`);
    } catch (err) {
      if (pgErrorCode(err) === '23503') {
        throw new AppError(409, 'ROOM_HAS_BOOKINGS', 'У комнаты есть брони — сначала отмените их');
      }
      throw err;
    }
    return reply.code(204).send();
  });
}
