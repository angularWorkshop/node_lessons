import type { FastifyPluginAsync } from 'fastify';
import { HttpError } from '../errors.ts';
import { IdempotencyStore } from '../idempotency.ts';
import { queryRooms, toListQuery, type ListQueryInput } from '../query.ts';
import { RoomStore, normalizeRoomInput, type RoomInput } from '../rooms.ts';
import {
  listQuerySchema,
  roomBodySchema,
  roomIdParamsSchema,
  roomPageSchema,
  roomPatchSchema,
  roomSchema,
} from '../schemas.ts';

type IdParams = { id: number };

export interface RoomsRoutesOptions {
  // TODO: опция больше не нужна — хранилище придёт из декоратора app.rooms (плагин store).
  store?: RoomStore;
}

/**
 * Плагин с маршрутами комнат. Пути — относительно префикса, с которым его зарегистрировали:
 *   app.register(roomsRoutes, { prefix: '/rooms', store })
 * Сам плагин не знает, что он живёт на /rooms: его можно смонтировать и на /api/v2/rooms.
 */
const roomsRoutes: FastifyPluginAsync<RoomsRoutesOptions> = async (app, opts) => {
  // TODO: const store = app.rooms; если декоратора нет (app.hasDecorator) — бросить Error со словом «store».
  const store = opts.store!;
  const idempotency = new IdempotencyStore();

  const notFound = (id: number) => new HttpError(404, 'NOT_FOUND', `Room ${id} not found`);

  const assertNameFree = (name: string, exceptId?: number) => {
    const existing = store.findByName(name);
    if (existing && existing.id !== exceptId) {
      throw new HttpError(409, 'CONFLICT', `Room with name "${name}" already exists`);
    }
  };

  app.get<{ Querystring: ListQueryInput }>(
    '/',
    { schema: { querystring: listQuerySchema, response: { 200: roomPageSchema } } },
    async (request) => queryRooms(store.list(), toListQuery(request.query)),
  );

  app.get<{ Params: IdParams }>(
    '/:id',
    { schema: { params: roomIdParamsSchema, response: { 200: roomSchema } } },
    async (request) => {
      const { id } = request.params;
      const room = store.get(id);
      if (!room) throw notFound(id);
      return room;
    },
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

    const input = normalizeRoomInput(body);
    assertNameFree(input.name);
    const room = store.create(input);
    request.log.info({ roomId: room.id }, 'room created');
    // app.prefix — префикс, с которым смонтирован плагин: Location верный при любом монтировании.
    const headers = { location: `${app.prefix}/${room.id}` };
    if (keyStr !== undefined) idempotency.save(keyStr, fingerprint, { status: 201, body: room, headers });
    return reply.code(201).headers(headers).send(room);
  });

  app.put<{ Params: IdParams; Body: RoomInput }>(
    '/:id',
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
    '/:id',
    { schema: { params: roomIdParamsSchema, body: roomPatchSchema, response: { 200: roomSchema } } },
    async (request) => {
      const { id } = request.params;
      if (!store.get(id)) throw notFound(id);
      const patch = normalizeRoomInput(request.body);
      if (patch.name !== undefined) assertNameFree(patch.name, id);
      return store.update(id, patch);
    },
  );

  app.delete<{ Params: IdParams }>('/:id', { schema: { params: roomIdParamsSchema } }, async (request, reply) => {
    const { id } = request.params;
    if (!store.delete(id)) throw notFound(id);
    request.log.info({ roomId: id }, 'room deleted');
    return reply.code(204).send();
  });
};

export default roomsRoutes;
