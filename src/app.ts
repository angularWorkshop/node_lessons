import { randomUUID } from 'node:crypto';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { bookingsRoutes } from './bookings.ts';
import type { Db } from './db.ts';
import { registerErrorHandler } from './errors.ts';
import { roomsRoutes } from './rooms.ts';

export interface AppOptions {
  logger?: FastifyServerOptions['logger'];
}

/** Входящий X-Request-Id принимаем, только если он похож на id: иначе в логи попадёт что угодно. */
const REQUEST_ID = /^[\w.-]{1,64}$/;

/**
 * Фабрика приложения: собирает Fastify-инстанс, но НЕ слушает порт.
 * server.ts вызывает listen() для превью, тесты — inject() без сети.
 */
export function buildApp(db: Db, options: AppOptions = {}): FastifyInstance {
  const app = Fastify({
    logger: options.logger ?? false,
    // Лишние поля — ошибка 400, а не тихое удаление.
    ajv: { customOptions: { removeAdditional: false } },
    genReqId: (req) => {
      const incoming = req.headers['x-request-id'];
      return typeof incoming === 'string' && REQUEST_ID.test(incoming) ? incoming : randomUUID();
    },
    // TODO: logController — поле requestId вместо reqId, стандартные строки запроса отключить.
  });
  registerErrorHandler(app);

  app.addHook('onRequest', async (request, reply) => {
    reply.header('x-request-id', request.id);
  });

  // TODO: onResponse — одна строка «request completed» на запрос (method, url, statusCode, responseTime).

  app.get('/health', async () => ({ status: 'ok' }));
  app.register(roomsRoutes, { db });
  app.register(bookingsRoutes, { db });

  return app;
}
