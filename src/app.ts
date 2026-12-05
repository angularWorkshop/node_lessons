import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { errorBody, errorHandler } from './errors.ts';
import { REQUEST_ID_HEADER, genReqId } from './request-id.ts';
import { RouteTable } from './route-table.ts';
import storePlugin from './plugins/store.ts';
import timingPlugin from './plugins/timing.ts';
import { RoomStore } from './rooms.ts';
import roomsRoutes from './routes/rooms.ts';
import usersRoutes from './routes/users.ts';
import { UserStore } from './users.ts';

export interface AppOptions {
  store?: RoomStore;
  users?: UserStore;
  /** Настройки pino: true, { level, stream } … По умолчанию логи выключены (тесты молчат). */
  logger?: FastifyServerOptions['logger'];
  /** Порог «медленного запроса» в мс (по умолчанию 1000). */
  slowRequestMs?: number;
}

/**
 * Фабрика приложения: собирает Fastify-инстанс, но НЕ слушает порт.
 * server.ts вызывает listen() для превью, тесты — app.inject() без сети.
 * Здесь — только общая настройка; маршруты живут в плагинах src/routes/*.
 */
export function buildApp(options: AppOptions = {}): FastifyInstance {
  // Завершающий слэш в Fastify значим: без этой опции GET /rooms/ попадает в /rooms/:id с id === ''.
  const app = Fastify({
    logger: options.logger ?? false,
    // id каждого запроса (request.id и reqId в логах) — из входящего X-Request-Id или новый UUID.
    genReqId,
    // Ошибки, которые Fastify отбивает ещё до маршрута и до setErrorHandler (битый percent-encoding
    // в URL), идут сюда. Отдаём их тем же обработчиком — формат ответа один на всё приложение.
    frameworkErrors: (err, request, reply) => errorHandler(err, request, reply),
    routerOptions: { ignoreTrailingSlash: true },
    ajv: {
      customOptions: {
        // По умолчанию Fastify ТИХО ВЫРЕЗАЕТ лишние поля — наш контракт: 400 на неизвестное поле.
        removeAdditional: false,
        // В details — все ошибки, а не только первая.
        allErrors: true,
      },
    },
  });

  app.setErrorHandler(errorHandler);

  // onRequest — самый ранний хук: срабатывает для любого запроса, включая 404/405 и ошибки,
  // поэтому заголовок окажется в каждом ответе. Хук на корне наследуют все плагины.
  app.addHook('onRequest', async (request, reply) => {
    reply.header(REQUEST_ID_HEADER, request.id);
  });

  // Fastify на неверный метод отвечает 404, а не 405. Хук onRoute на корне видит и маршруты
  // всех плагинов (с префиксами), поэтому таблица собирается для всего приложения.
  const routes = new RouteTable();
  app.addHook('onRoute', (route) => {
    for (const method of [route.method].flat()) routes.add(method, route.url);
  });

  app.setNotFoundHandler((request, reply) => {
    const path = request.url.split('?')[0]!;
    const allow = routes.allowedMethods(path);
    if (allow.length > 0) {
      return reply
        .code(405)
        .header('allow', allow.join(', '))
        .send(errorBody('METHOD_NOT_ALLOWED', `Method ${request.method} not allowed`));
    }
    return reply.code(404).send(errorBody('NOT_FOUND', `Route ${request.method} ${path} not found`));
  });

  // Сначала хранилища (декораторы на корне), потом маршруты, которые ими пользуются.
  app.register(timingPlugin, { slowRequestMs: options.slowRequestMs });
  app.register(storePlugin, { rooms: options.store, users: options.users });
  app.register(roomsRoutes, { prefix: '/rooms' });
  app.register(usersRoutes, { prefix: '/users' });

  return app;
}
