import Fastify, { type FastifyInstance } from 'fastify';
import { HttpError, errorBody, errorHandler } from './errors.ts';
import { parseId, searchParams } from './http.ts';
import { IdempotencyStore } from './idempotency.ts';
import { parseListQuery, queryRooms } from './query.ts';
import { RouteTable } from './route-table.ts';
import { RoomStore, validateRoomInput } from './rooms.ts';

export interface AppOptions {
  store?: RoomStore;
}

/**
 * Фабрика приложения: собирает Fastify-инстанс, но НЕ слушает порт.
 * server.ts вызывает listen() для превью, тесты — app.inject() без сети.
 */
export function buildApp(options: AppOptions = {}): FastifyInstance {
  const store = options.store ?? new RoomStore();
  const idempotency = new IdempotencyStore();
  // TODO 1: завершающий слэш. Сейчас GET /rooms/ попадает в /rooms/:id с id === ''.
  //         Передай в Fastify({ routerOptions: { ignoreTrailingSlash: true } }).
  const app = Fastify();

  app.setErrorHandler(errorHandler);

  // TODO 2: Fastify на неверный метод отвечает 404. Нужно 405 + Allow, как в S2:
  //  - const routes = new RouteTable() (src/route-table.ts — допиши его);
  //  - app.addHook('onRoute', (route) => …) ДО регистрации маршрутов: route.method — строка или массив;
  //  - app.setNotFoundHandler((request, reply) => …): путь без query, routes.allowedMethods(path);
  //    есть методы → 405, заголовок allow: 'GET, HEAD, POST', errorBody('METHOD_NOT_ALLOWED', …);
  //    нет → 404 errorBody('NOT_FOUND', …). errorBody — из ./errors.ts.
  void RouteTable;
  void errorBody;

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

  app.get<{ Params: { id: string } }>('/rooms/:id', async (request) => {
    const id = parseId(request.params.id);
    const room = store.get(id);
    if (!room) throw notFound(id);
    return room;
  });

  // Тело уже разобрано Fastify: JSON → объект, чужой Content-Type → 415, больше 1 МБ → 413.
  app.post('/rooms', async (request, reply) => {
    const body = request.body;
    const key = request.headers['idempotency-key'];
    const keyStr = Array.isArray(key) ? key[0] : key;
    let fingerprint = '';
    if (keyStr !== undefined) {
      IdempotencyStore.validateKey(keyStr);
      fingerprint = IdempotencyStore.fingerprint(body);
      const saved = idempotency.lookup(keyStr, fingerprint);
      if (saved) {
        return reply.code(saved.status).headers({ ...saved.headers, 'idempotency-replayed': 'true' }).send(saved.body);
      }
    }

    const input = validateRoomInput(body, false);
    assertNameFree(input.name);
    const room = store.create(input);
    const headers = { location: `/rooms/${room.id}` };
    if (keyStr !== undefined) idempotency.save(keyStr, fingerprint, { status: 201, body: room, headers });
    return reply.code(201).headers(headers).send(room);
  });

  app.put<{ Params: { id: string } }>('/rooms/:id', async (request) => {
    const id = parseId(request.params.id);
    if (!store.get(id)) throw notFound(id);
    const input = validateRoomInput(request.body, false);
    assertNameFree(input.name, id);
    return store.update(id, input);
  });

  app.patch<{ Params: { id: string } }>('/rooms/:id', async (request) => {
    const id = parseId(request.params.id);
    if (!store.get(id)) throw notFound(id);
    const patch = validateRoomInput(request.body, true);
    if (patch.name !== undefined) assertNameFree(patch.name, id);
    return store.update(id, patch);
  });

  app.delete<{ Params: { id: string } }>('/rooms/:id', async (request, reply) => {
    const id = parseId(request.params.id);
    if (!store.delete(id)) throw notFound(id);
    return reply.code(204).send();
  });

  return app;
}
