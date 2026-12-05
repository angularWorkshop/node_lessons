import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { bookingsRoutes } from './bookings.ts';
import type { Db } from './db.ts';
import { registerErrorHandler } from './errors.ts';
import { roomsRoutes } from './rooms.ts';

export interface AppOptions {
  logger?: FastifyServerOptions['logger'];
  /** За балансировщиком: доверять X-Forwarded-* (request.ip, request.protocol). */
  trustProxy?: boolean;
}

/**
 * Фабрика приложения: собирает Fastify-инстанс, но НЕ слушает порт.
 * server.ts вызывает listen() для превью, тесты — inject() без сети.
 */
export function buildApp(db: Db, options: AppOptions = {}): FastifyInstance {
  const app = Fastify({
    logger: options.logger ?? false,
    trustProxy: options.trustProxy ?? false,
    // Лишние поля — ошибка 400, а не тихое удаление.
    ajv: { customOptions: { removeAdditional: false } },
  });
  registerErrorHandler(app);

  app.get('/health', async () => ({ status: 'ok' }));
  app.register(roomsRoutes, { db });
  app.register(bookingsRoutes, { db });

  return app;
}
