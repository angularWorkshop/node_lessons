import type { IncomingMessage, ServerResponse } from 'node:http';
import { readJson, parseId } from './http.ts';
import { IdempotencyStore } from './idempotency.ts';
import { parseListQuery, queryRooms } from './query.ts';
import { RoomStore, validateRoomInput } from './rooms.ts';
import { HttpError, Router, sendJson, type RouterOptions } from './router.ts';

export interface AppOptions {
  store?: RoomStore;
  logger?: RouterOptions['logger'];
}

export type App = (req: IncomingMessage, res: ServerResponse) => Promise<void>;

/**
 * CRUD комнат с фильтрами списка из прошлых упражнений + две новые задачи (подробно — README.md):
 * 1. PUT /rooms/:id — полная замена (идемпотентно).
 * 2. POST /rooms — поддержка заголовка Idempotency-Key (src/idempotency.ts уже готов).
 */
export function createApp(options: AppOptions = {}): App {
  const store = options.store ?? new RoomStore();
  const router = new Router({ logger: options.logger });
  const idempotency = new IdempotencyStore();

  const notFound = (id: number) => new HttpError(404, 'NOT_FOUND', `Room ${id} not found`);

  const assertNameFree = (name: string, exceptId?: number) => {
    const existing = store.findByName(name);
    if (existing && existing.id !== exceptId) {
      throw new HttpError(409, 'CONFLICT', `Room with name "${name}" already exists`);
    }
  };

  router.get('/rooms', (_req, res, { query }) => {
    sendJson(res, 200, queryRooms(store.list(), parseListQuery(query)));
  });

  router.get('/rooms/:id', (_req, res, { params }) => {
    const id = parseId(params.id);
    const room = store.get(id);
    if (!room) throw notFound(id);
    sendJson(res, 200, room);
  });

  // TODO: Idempotency-Key. Если заголовок есть:
  //  - IdempotencyStore.validateKey(key) (400 на кривой ключ);
  //  - fingerprint = IdempotencyStore.fingerprint(body);
  //  - idempotency.lookup(key, fingerprint) вернул ответ → отдать его же (статус, тело, Location)
  //    плюс заголовок 'idempotency-replayed: true'; другое тело с тем же ключом → lookup бросит 422;
  //  - после УСПЕШНОГО создания — idempotency.save(key, fingerprint, { status, body, headers }).
  router.post('/rooms', async (req, res) => {
    const body = await readJson(req);
    void idempotency;
    const input = validateRoomInput(body, false);
    assertNameFree(input.name);
    const room = store.create(input);
    sendJson(res, 201, room, { location: `/rooms/${room.id}` });
  });

  // TODO: PUT /rooms/:id — полная замена. 404, если комнаты нет (PUT здесь не создаёт);
  //       тело проверяется как при создании (validateRoomInput(body, false)); 409 на чужое имя;
  //       успех → 200 с новой версией комнаты.
  router.put('/rooms/:id', () => {
    throw new HttpError(501, 'NOT_IMPLEMENTED', 'TODO');
  });

  router.patch('/rooms/:id', async (req, res, { params }) => {
    const id = parseId(params.id);
    if (!store.get(id)) throw notFound(id);
    const patch = validateRoomInput(await readJson(req), true);
    if (patch.name !== undefined) assertNameFree(patch.name, id);
    sendJson(res, 200, store.update(id, patch));
  });

  router.delete('/rooms/:id', (_req, res, { params }) => {
    const id = parseId(params.id);
    if (!store.delete(id)) throw notFound(id);
    res.writeHead(204).end();
  });

  return (req, res) => router.handle(req, res);
}
