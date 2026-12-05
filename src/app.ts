import Fastify, { type FastifyInstance } from 'fastify';
import type { Db } from './db.ts';
import { notFound, registerErrorHandler } from './errors.ts';
import { RoomsRepository } from './rooms.repository.ts';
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

/**
 * Фабрика приложения: собирает Fastify-инстанс, но НЕ слушает порт.
 * Обработчики только разбирают HTTP и зовут репозиторий — SQL здесь нет.
 */
export function buildApp(db: Db, options: { logger?: boolean } = {}): FastifyInstance {
  const app = Fastify({ logger: options.logger ?? false });
  registerErrorHandler(app);
  const rooms = new RoomsRepository(db);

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

  return app;
}
