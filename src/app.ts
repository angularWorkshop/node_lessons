import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { bookingsRoutes } from './bookings.ts';
import { TtlCache } from './cache.ts';
import type { Db } from './db.ts';
import { registerErrorHandler } from './errors.ts';
import { registerEtag } from './etag.ts';
import { roomsRoutes, type RoomPage } from './rooms.ts';

export interface AppOptions {
  logger?: FastifyServerOptions['logger'];
  /** Сколько живёт запись кэша списка комнат, мс. */
  cacheTtlMs?: number;
  /** Часы для кэша: в тестах — управляемые. */
  now?: () => number;
}

/**
 * Фабрика приложения: собирает Fastify-инстанс, но НЕ слушает порт.
 * server.ts вызывает listen() для превью, тесты — inject() без сети.
 */
export function buildApp(db: Db, options: AppOptions = {}): FastifyInstance {
  const app = Fastify({
    logger: options.logger ?? false,
    // Лишние поля — ошибка 400, а не тихое удаление.
    ajv: { customOptions: { removeAdditional: false } },
  });
  registerErrorHandler(app);
  registerEtag(app);

  const cache = new TtlCache<RoomPage>({
    ttlMs: options.cacheTtlMs ?? 30_000,
    maxEntries: 100,
    now: options.now,
  });

  app.get('/health', async () => ({ status: 'ok' }));
  app.register(roomsRoutes, { db, cache });
  app.register(bookingsRoutes, { db });

  return app;
}
