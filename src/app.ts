import type { IncomingMessage, ServerResponse } from 'node:http';
import { RoomStore } from './rooms.ts';
import { Router, sendJson, type RouterOptions } from './router.ts';

export interface AppOptions {
  store?: RoomStore;
  logger?: RouterOptions['logger'];
}

export type App = (req: IncomingMessage, res: ServerResponse) => Promise<void>;

/**
 * Собирает приложение: роуты + хранилище. Фабрика без listen():
 * server.ts слушает порт, тесты зовут app напрямую.
 * Пока есть только список комнат; создание и остальной CRUD — в следующих упражнениях темы.
 */
export function createApp(options: AppOptions = {}): App {
  const store = options.store ?? new RoomStore();
  const router = new Router({ logger: options.logger });

  router.get('/rooms', (_req, res) => {
    sendJson(res, 200, store.list());
  });

  return (req, res) => router.handle(req, res);
}
