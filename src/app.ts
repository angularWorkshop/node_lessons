import type { IncomingMessage, ServerResponse } from 'node:http';
import { readJson } from './http.ts';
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
 * Ошибки бросаются как HttpError — router.handle превращает их в { error: { code, message, details? } }.
 */
export function createApp(options: AppOptions = {}): App {
  const store = options.store ?? new RoomStore();
  const router = new Router({ logger: options.logger });

  router.get('/rooms', (_req, res) => {
    sendJson(res, 200, store.list());
  });

  // TODO: POST /rooms — readJson(req) → validateRoomInput(body, false) →
  //       имя занято (store.findByName, без учёта регистра) → 409 CONFLICT;
  //       успех → 201, заголовок Location: /rooms/<id>, тело — созданная комната.
  router.post('/rooms', async (req) => {
    void readJson;
    void validateRoomInput;
    void req;
    throw new HttpError(501, 'NOT_IMPLEMENTED', 'TODO');
  });

  return (req, res) => router.handle(req, res);
}
