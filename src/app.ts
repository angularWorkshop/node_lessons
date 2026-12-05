import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { bookingsRoutes } from './bookings.ts';
import type { Db } from './db.ts';
import { registerErrorHandler } from './errors.ts';
import { roomsRoutes } from './rooms.ts';
import { registerSwagger } from './swagger.ts';

export interface AppOptions {
  logger?: FastifyServerOptions['logger'];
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
  registerSwagger(app);

  // Служебный маршрут — не часть контракта API: hide убирает его из спецификации.
  app.get('/health', { schema: { hide: true } }, async () => ({ status: 'ok' }));
  app.register(roomsRoutes, { db });
  app.register(bookingsRoutes, { db });

  return app;
}
