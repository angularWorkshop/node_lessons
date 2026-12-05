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
 * Собирает приложение: роуты + хранилище. Как buildApp(db) в следующих модулях —
 * фабрика без listen(): server.ts слушает порт, тесты зовут app напрямую.
 */
export function createApp(options: AppOptions = {}): App {
  const store = options.store ?? new RoomStore();
  const router = new Router({ logger: options.logger });

  const notFound = (id: number) => new HttpError(404, 'NOT_FOUND', `Room ${id} not found`);

  const assertNameFree = (name: string, exceptId?: number) => {
    const existing = store.findByName(name);
    if (existing && existing.id !== exceptId) {
      throw new HttpError(409, 'CONFLICT', `Room with name "${name}" already exists`);
    }
  };

  const idempotency = new IdempotencyStore();

  // Фильтры, сортировка и пагинация — в query-параметрах; ответ — конверт { items, total, limit, offset }.
  router.get('/rooms', (_req, res, { query }) => {
    sendJson(res, 200, queryRooms(store.list(), parseListQuery(query)));
  });

  router.get('/rooms/:id', (_req, res, { params }) => {
    const id = parseId(params.id);
    const room = store.get(id);
    if (!room) throw notFound(id);
    sendJson(res, 200, room);
  });

  // POST не идемпотентен: повтор создаёт вторую комнату. Idempotency-Key делает повтор безопасным.
  router.post('/rooms', async (req, res) => {
    const body = await readJson(req);
    const key = req.headers['idempotency-key'];
    const keyStr = Array.isArray(key) ? key[0] : key;
    let fingerprint = '';
    if (keyStr !== undefined) {
      IdempotencyStore.validateKey(keyStr);
      fingerprint = IdempotencyStore.fingerprint(body);
      const saved = idempotency.lookup(keyStr, fingerprint);
      if (saved) {
        return sendJson(res, saved.status, saved.body, { ...saved.headers, 'idempotency-replayed': 'true' });
      }
    }

    const input = validateRoomInput(body, false);
    assertNameFree(input.name);
    const room = store.create(input);
    const headers = { location: `/rooms/${room.id}` };
    if (keyStr !== undefined) idempotency.save(keyStr, fingerprint, { status: 201, body: room, headers });
    sendJson(res, 201, room, headers);
  });

  // PUT — полная замена: тело проверяется как при создании, не переданное equipment становится [].
  // Повтор того же PUT даёт тот же результат — метод идемпотентен.
  router.put('/rooms/:id', async (req, res, { params }) => {
    const id = parseId(params.id);
    if (!store.get(id)) throw notFound(id);
    const input = validateRoomInput(await readJson(req), false);
    assertNameFree(input.name, id);
    sendJson(res, 200, store.update(id, input));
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
