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

/**
 * Пути полей, которые pino заменит на '[REDACTED]' до записи строки.
 * '*.password' — поле password на втором уровне любого объекта (body.password, user.password).
 */
export const REDACT_PATHS = [
  'headers.authorization',
  'headers.cookie',
  'headers["x-api-key"]',
  '*.password',
];

/** Редактирование секретов — часть логгера приложения, кто бы ни передал опции логгера. */
function loggerOptions(logger: AppOptions['logger']): FastifyServerOptions['logger'] {
  if (!logger) return false;
  const base = logger === true ? {} : logger;
  return { ...base, redact: { paths: REDACT_PATHS, censor: '[REDACTED]' } };
}

/**
 * Фабрика приложения: собирает Fastify-инстанс, но НЕ слушает порт.
 * server.ts вызывает listen() для превью, тесты — inject() без сети.
 */
export function buildApp(db: Db, options: AppOptions = {}): FastifyInstance {
  const app = Fastify({
    logger: loggerOptions(options.logger),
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

  // Одна строка на запрос. Заголовки — для отладки; токены и cookie в них закрывает redact.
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
