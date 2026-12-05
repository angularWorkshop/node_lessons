import swagger from '@fastify/swagger';
import Fastify, { type FastifyInstance } from 'fastify';
import { registerAuth } from './auth/guard.ts';
import { createDb } from './db/client.ts';
import { registerErrorHandling } from './errors.ts';
import { authRoutes, seedAdmin } from './routes/auth.ts';
import { bookingRoutes } from './routes/bookings.ts';
import { roomRoutes } from './routes/rooms.ts';

export interface AppOptions {
  /** Папка PGlite; не задана — база в памяти. */
  dataDir?: string;
  /** Секрет подписи токенов. */
  jwtSecret?: string;
  /** Админ, который создаётся при старте, если его ещё нет. */
  admin?: { email: string; password: string };
  logger?: boolean;
}

const DEV_SECRET = 'dev-secret-change-me-0123456789';

/**
 * Фабрика приложения (контракт S9): база + миграции + маршруты, БЕЗ listen().
 * server.ts слушает порт, зачётный сьют зовёт inject(). close() закрывает и базу.
 */
export async function buildApp(options: AppOptions = {}): Promise<FastifyInstance> {
  const db = await createDb(options.dataDir);
  await seedAdmin(db, options.admin);
  const secret = options.jwtSecret ?? DEV_SECRET;

  const app = Fastify({
    logger: options.logger ?? false,
    // Две настройки Ajv по умолчанию расходятся с контрактом: removeAdditional молча выкидывает
    // лишние поля (а нужен 400), coerceTypes: 'array' превращает строку "проектор" в ["проектор"].
    // coerceTypes: true оставляет приведение скаляров — оно нужно для query и params ("20" → 20).
    ajv: { customOptions: { removeAdditional: false, coerceTypes: true } },
  });
  app.addHook('onClose', async () => {
    await db.$client.close();
  });

  registerErrorHandling(app);
  registerAuth(app, secret);

  await app.register(swagger, {
    openapi: {
      openapi: '3.0.3',
      info: { title: 'API бронирования переговорок', version: '1.0.0' },
      components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
    },
  });

  app.get('/health', { config: { public: true }, schema: { hide: true } }, async () => ({ status: 'ok' }));
  app.get('/openapi.json', { config: { public: true }, schema: { hide: true } }, async () => app.swagger());

  authRoutes(app, db, secret);
  roomRoutes(app, db);
  bookingRoutes(app, db);

  await app.ready();
  return app;
}
