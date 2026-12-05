import { randomUUID } from 'node:crypto';
import Fastify, { LogController, type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { authRoutes } from './auth.ts';
import { bookingsRoutes } from './bookings.ts';
import type { Db } from './db.ts';
import { registerErrorHandler } from './errors.ts';
import { roomsRoutes } from './rooms.ts';

export interface AppOptions {
  logger?: FastifyServerOptions['logger'];
}

/** Входящий X-Request-Id принимаем, только если он похож на id: иначе в логи попадёт что угодно. */
const REQUEST_ID = /^[\w.-]{1,64}$/;

// TODO: список путей к секретам (REDACT_PATHS) и функция, которая добавляет redact к опциям логгера.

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
    // requestId — поле во всех строках request.log; свои строки начала/конца запроса пишем сами.
    logController: new LogController({ requestIdLogLabel: 'requestId', disableRequestLogging: true }),
  });
  registerErrorHandler(app);

  app.addHook('onRequest', async (request, reply) => {
    reply.header('x-request-id', request.id);
  });

  // Одна строка на запрос. Заголовки добавлены для отладки — и вместе с ними в лог поехали токены.
  app.addHook('onResponse', async (request, reply) => {
    const line = {
      method: request.method,
      url: request.url,
      statusCode: reply.statusCode,
      responseTime: Math.round(reply.elapsedTime),
      headers: request.headers,
    };
    if (reply.statusCode >= 500) request.log.error(line, 'request completed');
    else request.log.info(line, 'request completed');
  });

  app.get('/health', async () => ({ status: 'ok' }));
  app.register(authRoutes);
  app.register(roomsRoutes, { db });
  app.register(bookingsRoutes, { db });

  return app;
}
