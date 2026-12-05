import Fastify, { type FastifyInstance } from 'fastify';
import { HttpError, errorHandler } from './errors.ts';
import { parseId, searchParams } from './http.ts';
import { IdempotencyStore } from './idempotency.ts';
import { parseListQuery, queryRooms } from './query.ts';
import { RoomStore, validateRoomInput } from './rooms.ts';

export interface AppOptions {
  store?: RoomStore;
}

/**
 * Фабрика приложения: собирает Fastify-инстанс, но НЕ слушает порт.
 * server.ts вызывает listen() для превью, тесты — app.inject() без сети.
 *
 * RoomStore, validateRoomInput, parseListQuery, IdempotencyStore перенесены из S2 без изменений.
 * GET /rooms уже переехал — используй его как образец. Подробно задача — в README.md.
 */
export function buildApp(options: AppOptions = {}): FastifyInstance {
  const store = options.store ?? new RoomStore();
  const idempotency = new IdempotencyStore();
  const app = Fastify();

  app.setErrorHandler(errorHandler);

  const notFound = (id: number) => new HttpError(404, 'NOT_FOUND', `Room ${id} not found`);

  const assertNameFree = (name: string, exceptId?: number) => {
    const existing = store.findByName(name);
    if (existing && existing.id !== exceptId) {
      throw new HttpError(409, 'CONFLICT', `Room with name "${name}" already exists`);
    }
  };

  // Возвращённое из async-обработчика значение Fastify сам сериализует в JSON со статусом 200.
  app.get('/rooms', async (request) => {
    return queryRooms(store.list(), parseListQuery(searchParams(request.url)));
  });

  // TODO: GET /rooms/:id — app.get<{ Params: { id: string } }>(…); parseId → store.get → notFound.
  // TODO: POST /rooms — тело уже в request.body (Fastify сам разобрал JSON); validateRoomInput(body, false),
  //       assertNameFree, store.create → reply.code(201).header('location', `/rooms/${id}`).send(room).
  //       Плюс Idempotency-Key, как в S2: validateKey → fingerprint → lookup → … → save.
  // TODO: PUT /rooms/:id (полная замена), PATCH /rooms/:id (частичная), DELETE /rooms/:id (204 без тела).
  void parseId;
  void validateRoomInput;
  void assertNameFree;
  void notFound;
  void idempotency;

  return app;
}
