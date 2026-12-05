import fastifyCors from '@fastify/cors';
import fastifyHelmet from '@fastify/helmet';
import fastifyJwt from '@fastify/jwt';
import fastifyRateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance } from 'fastify';
import './auth/types.ts';
import { ACCESS_TOKEN_TTL, BODY_LIMIT, CORS_ORIGINS, JWT_SECRET } from './config.ts';
import type { Db } from './db/db.ts';
import { AppError, registerErrorHandlers } from './errors.ts';
import { authRoutes } from './routes/auth.ts';
import { bookingsRoutes } from './routes/bookings.ts';
import { roomsRoutes } from './routes/rooms.ts';

export interface AppOptions {
  logger?: boolean;
  /** Разрешённые источники для CORS. По умолчанию — CORS_ORIGINS из конфига. */
  corsOrigins?: string[];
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
    // Тело больше лимита Fastify отвергает до парсинга: 413 → PAYLOAD_TOO_LARGE в нашем формате.
    bodyLimit: BODY_LIMIT,
  });
  registerErrorHandlers(app);

  // Заголовки безопасности на каждый ответ, включая ошибки.
  app.register(fastifyHelmet);
  // CORS: только из списка, без '*'. Токен приходит в Authorization, куки не нужны — credentials выключены.
  app.register(fastifyCors, {
    origin: options.corsOrigins ?? CORS_ORIGINS,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  });

  // JWT теперь подписывает плагин — HS256, ровно то, что ты написал руками в src/auth/jwt.ts.
  app.register(fastifyJwt, {
    secret: JWT_SECRET,
    sign: { expiresIn: ACCESS_TOKEN_TTL },
    // request.jwtVerify() кладёт в request.user не сырой payload, а { id, email, role } — как в S8.
    formatUser: (payload) => ({ id: payload.sub, email: payload.email, role: payload.role }),
  });

  // Лимит запросов в памяти процесса — только на маршрутах с config.rateLimit (global: false).
  // Регистрируем ДО маршрутов: плагин подключается к ним через хук onRoute.
  app.register(fastifyRateLimit, {
    global: false,
    // Плагин бросает то, что вернёт builder; setErrorHandler превращает это в наш формат.
    errorResponseBuilder: (_request, context) =>
      new AppError(429, 'RATE_LIMITED', `Слишком много попыток. Повторите через ${Math.ceil(context.ttl / 1000)} с`),
  });

  app.get('/health', async () => ({ status: 'ok' }));
  app.register(authRoutes, { db });
  app.register(roomsRoutes, { db });
  app.register(bookingsRoutes, { db });

  return app;
}
