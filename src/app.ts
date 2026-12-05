import Fastify, { type FastifyInstance } from 'fastify';
import type { Db } from './db/db.ts';
import { registerErrorHandlers } from './errors.ts';
import { authRoutes } from './routes/auth.ts';
import { bookingsRoutes } from './routes/bookings.ts';
import { roomsRoutes } from './routes/rooms.ts';

export interface AppOptions {
  logger?: boolean;
}

/**
 * Фабрика приложения: собирает Fastify-инстанс, но НЕ слушает порт.
 * server.ts вызывает listen() для превью, тесты — inject() без сети.
 */
export function buildApp(db: Db, options: AppOptions = {}): FastifyInstance {
  const app = Fastify({
    logger: options.logger ?? false,
    // Строгие схемы: лишнее поле в теле — 400, а не молча выброшенное поле (как в S2).
    ajv: { customOptions: { removeAdditional: false } },
  });
  registerErrorHandlers(app);

  app.get('/health', async () => ({ status: 'ok' }));
  app.register(authRoutes, { db });
  app.register(roomsRoutes, { db });
  app.register(bookingsRoutes, { db });

  return app;
}
