import { asc, eq, gt } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { decodeIdCursor, encodeCursor } from '../cursor.ts';
import { pgCode, type Db } from '../db/client.ts';
import { rooms } from '../db/schema.ts';
import { conflict, notFound } from '../errors.ts';
import { bearer, idParams, pageQuery } from './schemas.ts';

const roomSchema = {
  type: 'object',
  properties: {
    id: { type: 'integer' },
    name: { type: 'string' },
    capacity: { type: 'integer' },
    equipment: { type: 'array', items: { type: 'string' } },
  },
} as const;

interface RoomBody {
  name: string;
  capacity: number;
  equipment?: string[];
}

export function roomRoutes(app: FastifyInstance, db: Db): void {
  app.get<{ Querystring: { limit: number; cursor?: string } }>(
    '/rooms',
    {
      schema: {
        tags: ['rooms'],
        security: bearer,
        querystring: { type: 'object', additionalProperties: false, properties: pageQuery },
        response: { 200: { type: 'object', properties: { items: { type: 'array', items: roomSchema }, nextCursor: { type: ['string', 'null'] } } } },
      },
    },
    async (request) => {
      const { limit, cursor } = request.query;
      const afterId = cursor ? decodeIdCursor(cursor) : 0;
      // Keyset: WHERE id > :cursor ORDER BY id LIMIT n+1 — лишняя запись говорит, есть ли следующая страница.
      const rows = await db.select().from(rooms).where(gt(rooms.id, afterId)).orderBy(asc(rooms.id)).limit(limit + 1);
      const items = rows.slice(0, limit);
      return { items, nextCursor: rows.length > limit ? encodeCursor([items.at(-1)!.id]) : null };
    },
  );

  app.get<{ Params: { id: number } }>(
    '/rooms/:id',
    { schema: { tags: ['rooms'], security: bearer, params: idParams, response: { 200: roomSchema } } },
    async (request) => {
      const [room] = await db.select().from(rooms).where(eq(rooms.id, request.params.id));
      if (!room) throw notFound(`Комната ${request.params.id} не найдена`);
      return room;
    },
  );

  app.post<{ Body: RoomBody }>(
    '/rooms',
    {
      config: { roles: ['admin'] },
      schema: {
        tags: ['rooms'],
        security: bearer,
        body: {
          type: 'object',
          required: ['name', 'capacity'],
          additionalProperties: false,
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 100 },
            capacity: { type: 'integer', minimum: 1, maximum: 1000 },
            equipment: { type: 'array', maxItems: 20, items: { type: 'string', minLength: 1, maxLength: 50 } },
          },
        },
        response: { 201: roomSchema },
      },
    },
    async (request, reply) => {
      const { name, capacity, equipment = [] } = request.body;
      try {
        const [room] = await db.insert(rooms).values({ name, capacity, equipment }).returning();
        return reply.code(201).header('location', `/rooms/${room!.id}`).send(room);
      } catch (err) {
        if (pgCode(err) === '23505') throw conflict(`Комната «${name}» уже есть`);
        throw err;
      }
    },
  );

  app.delete<{ Params: { id: number } }>(
    '/rooms/:id',
    { config: { roles: ['admin'] }, schema: { tags: ['rooms'], security: bearer, params: idParams } },
    async (request, reply) => {
      // Брони комнаты удаляет ON DELETE CASCADE в базе.
      const deleted = await db.delete(rooms).where(eq(rooms.id, request.params.id)).returning({ id: rooms.id });
      if (!deleted.length) throw notFound(`Комната ${request.params.id} не найдена`);
      return reply.code(204).send();
    },
  );
}
