import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { bookingsRoutes } from './bookings.ts';
import type { Db } from './db.ts';
import { registerErrorHandler } from './errors.ts';
import { healthRoutes } from './health.ts';
import { drainOnClose } from './lifecycle.ts';
import { roomsRoutes } from './rooms.ts';

export interface AppOptions {
  logger?: FastifyServerOptions['logger'];
  /** Сколько ждать ответа БД в /ready, мс. */
  readyTimeoutMs?: number;
}

/**
 * Фабрика приложения: собирает Fastify-инстанс, но НЕ слушает порт.
 * server.ts вызывает listen() для превью, тесты — inject() без сети.
 * Приложение владеет базой: app.close() дожидается запросов в работе и закрывает PGlite.
 */
export function buildApp(db: Db, options: AppOptions = {}): FastifyInstance {
  const app = Fastify({
    logger: options.logger ?? false,
    // Лишние поля — ошибка 400, а не тихое удаление.
    ajv: { customOptions: { removeAdditional: false } },
  });
  registerErrorHandler(app);

  drainOnClose(app);
  app.addHook('onClose', async () => {
    await db.$client.close();
  });

  app.register(healthRoutes, { db, timeoutMs: options.readyTimeoutMs ?? 2000 });
  app.register(roomsRoutes, { db });
  app.register(bookingsRoutes, { db });

  return app;
}
