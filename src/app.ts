import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { HttpError, errorBody, errorHandler } from './errors.ts';
import { IdempotencyStore } from './idempotency.ts';
import { queryRooms, toListQuery, type ListQueryInput } from './query.ts';
import { RouteTable } from './route-table.ts';
import { RoomStore, normalizeRoomInput, type RoomInput } from './rooms.ts';
import {
  listQuerySchema,
  roomBodySchema,
  roomIdParamsSchema,
  roomPageSchema,
  roomPatchSchema,
  roomSchema,
  userListSchema,
  userSchema,
} from './schemas.ts';
import { UserStore } from './users.ts';

/** params после схемы: id уже число. */
type IdParams = { id: number };

export interface AppOptions {
  store?: RoomStore;
  users?: UserStore;
  /** Настройки pino: true, { level, stream } … По умолчанию логи выключены (тесты молчат). */
  logger?: FastifyServerOptions['logger'];
}

/**
 * Фабрика приложения: собирает Fastify-инстанс, но НЕ слушает порт.
 * server.ts вызывает listen() для превью, тесты — app.inject() без сети.
 *
 * TODO: маршруты комнат и пользователей переезжают в плагины src/routes/rooms.ts и src/routes/users.ts.
 * Здесь останется общая настройка и две строки:
 *   app.register(roomsRoutes, { prefix: '/rooms', store });
 *   app.register(usersRoutes, { prefix: '/users', users });
 */
export function buildApp(options: AppOptions = {}): FastifyInstance {
  const store = options.store ?? new RoomStore();
  const users = options.users ?? new UserStore();
  const idempotency = new IdempotencyStore();
  // Завершающий слэш в Fastify значим: без этой опции GET /rooms/ попадает в /rooms/:id с id === ''.
  // С ней /rooms/ и /rooms — один и тот же маршрут, как было в нашем роутере из S2.
  const app = Fastify({
    logger: options.logger ?? false,
    routerOptions: { ignoreTrailingSlash: true },
    ajv: {
      customOptions: {
        // По умолчанию Fastify ТИХО ВЫРЕЗАЕТ лишние поля (removeAdditional: true) вместо ошибки.
        // Наш контракт из S2 — 400 на неизвестное поле, поэтому выключаем.
        removeAdditional: false,
        // Собрать все ошибки, а не остановиться на первой: в details — все проблемные поля.
        allErrors: true,
      },
    },
  });

  app.setErrorHandler(errorHandler);

  // Fastify на неверный метод отвечает 404, а не 405: для него это просто «маршрут не найден».
  // Собираем таблицу маршрутов (хук должен стоять ДО регистрации маршрутов) и в обработчике 404
  // проверяем, есть ли такой путь с другим методом.
  const routes = new RouteTable();
  app.addHook('onRoute', (route) => {
    for (const method of [route.method].flat()) routes.add(method, route.url);
  });

  app.setNotFoundHandler((request, reply) => {
    const path = request.url.split('?')[0]!;
    const allow = routes.allowedMethods(path);
    if (allow.length > 0) {
      return reply
        .code(405)
        .header('allow', allow.join(', '))
        .send(errorBody('METHOD_NOT_ALLOWED', `Method ${request.method} not allowed`));
    }
    return reply.code(404).send(errorBody('NOT_FOUND', `Route ${request.method} ${path} not found`));
  });

  const notFound = (id: number) => new HttpError(404, 'NOT_FOUND', `Room ${id} not found`);

  const assertNameFree = (name: string, exceptId?: number) => {
    const existing = store.findByName(name);
    if (existing && existing.id !== exceptId) {
      throw new HttpError(409, 'CONFLICT', `Room with name "${name}" already exists`);
    }
  };

  app.get<{ Querystring: ListQueryInput }>('/rooms', { schema: { querystring: listQuerySchema, response: { 200: roomPageSchema } } }, async (request) => {
    return queryRooms(store.list(), toListQuery(request.query));
  });

  app.get<{ Params: IdParams }>(
    '/rooms/:id',
    { schema: { params: roomIdParamsSchema, response: { 200: roomSchema } } },
    async (request) => {
      const { id } = request.params;
      const room = store.get(id);
      if (!room) throw notFound(id);
      return room;
    },
  );

  app.post<{ Body: RoomInput }>('/rooms', { schema: { body: roomBodySchema, response: { 201: roomSchema } } }, async (request, reply) => {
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

    const input = normalizeRoomInput(body);
    assertNameFree(input.name);
    const room = store.create(input);
    // request.log — дочерний логгер: в каждой строке уже есть reqId этого запроса.
    request.log.info({ roomId: room.id }, 'room created');
    const headers = { location: `/rooms/${room.id}` };
    if (keyStr !== undefined) idempotency.save(keyStr, fingerprint, { status: 201, body: room, headers });
    return reply.code(201).headers(headers).send(room);
  });

  app.put<{ Params: IdParams; Body: RoomInput }>(
    '/rooms/:id',
    { schema: { params: roomIdParamsSchema, body: roomBodySchema, response: { 200: roomSchema } } },
    async (request) => {
      const { id } = request.params;
      if (!store.get(id)) throw notFound(id);
      const input = normalizeRoomInput(request.body);
      assertNameFree(input.name, id);
      return store.update(id, input);
    },
  );

  app.patch<{ Params: IdParams; Body: Partial<RoomInput> }>(
    '/rooms/:id',
    { schema: { params: roomIdParamsSchema, body: roomPatchSchema, response: { 200: roomSchema } } },
    async (request) => {
      const { id } = request.params;
      if (!store.get(id)) throw notFound(id);
      const patch = normalizeRoomInput(request.body);
      if (patch.name !== undefined) assertNameFree(patch.name, id);
      return store.update(id, patch);
    },
  );

  app.delete<{ Params: IdParams }>('/rooms/:id', { schema: { params: roomIdParamsSchema } }, async (request, reply) => {
    const { id } = request.params;
    if (!store.delete(id)) throw notFound(id);
    request.log.info({ roomId: id }, 'room deleted');
    return reply.code(204).send();
  });

  // Схема ответа отрезает passwordHash: обработчик возвращает объект из хранилища как есть.
  app.get('/users', { schema: { response: { 200: userListSchema } } }, async () => {
    const items = users.list();
    return { items, total: items.length };
  });

  app.get<{ Params: IdParams }>(
    '/users/:id',
    { schema: { params: roomIdParamsSchema, response: { 200: userSchema } } },
    async (request) => {
      const user = users.get(request.params.id);
      if (!user) throw new HttpError(404, 'NOT_FOUND', `User ${request.params.id} not found`);
      return user;
    },
  );

  return app;
}
