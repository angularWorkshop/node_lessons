import Fastify, { type FastifyInstance } from 'fastify';
import type { Db } from './db.ts';
import { conflict, notFound, pgCode, registerErrorHandler } from './errors.ts';
import { roomsQuerySchema, searchRooms, type NewRoom, type Room, type RoomsQuery } from './rooms.ts';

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

/**
 * Фабрика приложения: собирает Fastify-инстанс, но НЕ слушает порт.
 * server.ts вызывает listen() для превью, тесты — inject() без сети.
 */
export function buildApp(db: Db, options: { logger?: boolean } = {}): FastifyInstance {
  const app = Fastify({ logger: options.logger ?? false });
  registerErrorHandler(app);

  app.get('/health', async () => ({ status: 'ok' }));

  app.get<{ Querystring: RoomsQuery }>('/rooms', { schema: { querystring: roomsQuerySchema } }, async (request) =>
    searchRooms(db, request.query),
  );

  app.get<{ Params: { id: number } }>('/rooms/:id', { schema: { params: idParams } }, async (request) => {
    const { rows } = await db.query<Room>('SELECT id, name, capacity FROM rooms WHERE id = $1', [request.params.id]);
    if (!rows[0]) throw notFound(`Room ${request.params.id} not found`);
    return rows[0];
  });

  app.post<{ Body: NewRoom }>('/rooms', { schema: { body: roomBody } }, async (request, reply) => {
    const { name, capacity } = request.body;
    try {
      const { rows } = await db.query<Room>(
        'INSERT INTO rooms (name, capacity) VALUES ($1, $2) RETURNING id, name, capacity',
        [name, capacity],
      );
      const room = rows[0]!;
      return reply.code(201).header('location', `/rooms/${room.id}`).send(room);
    } catch (err) {
      if (pgCode(err) === '23505') throw conflict(`Room "${name}" already exists`);
      throw err;
    }
  });

  app.delete<{ Params: { id: number } }>('/rooms/:id', { schema: { params: idParams } }, async (request, reply) => {
    const { rows } = await db.query('DELETE FROM rooms WHERE id = $1 RETURNING id', [request.params.id]);
    if (!rows[0]) throw notFound(`Room ${request.params.id} not found`);
    return reply.code(204).send();
  });

  return app;
}
