// МУТАНТ (не редактировать): PATCH без схемы тела — capacity: -5 проходит
// Копия исходника с одной подложенной ошибкой — грейдер подменяет им модуль из src/.
import type { FastifyPluginAsync } from 'fastify';
import { IdempotencyStore } from '../../src/idempotency.ts';
import idempotencyPlugin from '../../src/plugins/idempotency.ts';
import { toListQuery, type ListQueryInput } from '../../src/query.ts';
import { RoomService } from '../../src/rooms-service.ts';
import type { RoomInput } from '../../src/rooms.ts';
import {
  listQuerySchema,
  roomBodySchema,
  roomIdParamsSchema,
  roomPageSchema,
  roomPatchSchema,
  roomSchema,
} from '../../src/schemas.ts';

type IdParams = { id: number };

/**
 * Плагин с маршрутами комнат: app.register(roomsRoutes, { prefix: '/rooms' }).
 * Маршруты «тонкие»: разобрать запрос → вызвать сервис → ответить. Правила (404, 409)
 * живут в RoomService и выражены доменными ошибками; статус выберет общий обработчик ошибок.
 */
const roomsRoutes: FastifyPluginAsync = async (app) => {
  if (!app.hasDecorator('rooms')) {
    throw new Error('roomsRoutes: нет app.rooms — зарегистрируй плагин store раньше маршрутов');
  }
  const rooms = new RoomService(app.rooms);
  // Ключи идемпотентности нужны только комнатам: плагин зарегистрирован внутри плагина комнат.
  await app.register(idempotencyPlugin);
  const idempotency = app.idempotency;

  app.get<{ Querystring: ListQueryInput }>(
    '/',
    { schema: { querystring: listQuerySchema, response: { 200: roomPageSchema } } },
    async (request) => rooms.list(toListQuery(request.query)),
  );

  app.get<{ Params: IdParams }>(
    '/:id',
    { schema: { params: roomIdParamsSchema, response: { 200: roomSchema } } },
    async (request) => rooms.get(request.params.id),
  );

  app.post<{ Body: RoomInput }>('/', { schema: { body: roomBodySchema, response: { 201: roomSchema } } }, async (request, reply) => {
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

    const room = rooms.create(body);
    request.log.info({ roomId: room.id }, 'room created');
    const headers = { location: `${app.prefix}/${room.id}` };
    if (keyStr !== undefined) idempotency.save(keyStr, fingerprint, { status: 201, body: room, headers });
    return reply.code(201).headers(headers).send(room);
  });

  app.put<{ Params: IdParams; Body: RoomInput }>(
    '/:id',
    { schema: { params: roomIdParamsSchema, body: roomBodySchema, response: { 200: roomSchema } } },
    async (request) => rooms.replace(request.params.id, request.body),
  );

  app.patch<{ Params: IdParams; Body: Partial<RoomInput> }>(
    '/:id',
    { schema: { params: roomIdParamsSchema, response: { 200: roomSchema } } },
    async (request) => rooms.update(request.params.id, request.body),
  );

  app.delete<{ Params: IdParams }>('/:id', { schema: { params: roomIdParamsSchema } }, async (request, reply) => {
    rooms.delete(request.params.id);
    request.log.info({ roomId: request.params.id }, 'room deleted');
    return reply.code(204).send();
  });
};

export default roomsRoutes;
