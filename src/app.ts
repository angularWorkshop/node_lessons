import type { IncomingMessage, ServerResponse } from 'node:http';
import { readJson, parseId } from './http.ts';
import { RoomStore, validateRoomInput } from './rooms.ts';
import { HttpError, Router, sendJson, type RouterOptions } from './router.ts';

export interface AppOptions {
  store?: RoomStore;
  logger?: RouterOptions['logger'];
}

export type App = (req: IncomingMessage, res: ServerResponse) => Promise<void>;

/**
 * Собирает приложение: роуты + хранилище. Фабрика без listen():
 * server.ts слушает порт, тесты зовут app напрямую.
 *
 * Ошибки бросайте как HttpError — router.handle сам превратит их в
 * { error: { code, message, details? } } с нужным статусом.
 */
export function createApp(options: AppOptions = {}): App {
  const store = options.store ?? new RoomStore();
  const router = new Router({ logger: options.logger });

  router.get('/rooms', (_req, res) => {
    sendJson(res, 200, store.list());
  });

  const todo = () => {
    throw new HttpError(501, 'NOT_IMPLEMENTED', 'TODO');
  };

  // TODO: GET /rooms/:id — 200 с комнатой; нет такой → 404 NOT_FOUND; id кривой → 400 (parseId уже умеет).
  router.get('/rooms/:id', todo);

  router.post('/rooms', async (req, res) => {
    const input = validateRoomInput(await readJson(req), false);
    if (store.findByName(input.name)) {
      throw new HttpError(409, 'CONFLICT', `Room with name "${input.name}" already exists`);
    }
    const room = store.create(input);
    sendJson(res, 201, room, { location: `/rooms/${room.id}` });
  });

  // TODO: PATCH /rooms/:id — частичное обновление (validateRoomInput(body, true)); 404, 400, 409 как выше;
  //       переименование комнаты в её же имя — не конфликт. Успех → 200 с обновлённой комнатой.
  router.patch('/rooms/:id', todo);

  // TODO: DELETE /rooms/:id — 204 без тела; нет такой → 404.
  router.delete('/rooms/:id', todo);

  void parseId;
  return (req, res) => router.handle(req, res);
}
