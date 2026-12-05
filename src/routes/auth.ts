import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { authenticate } from '../auth/hook.ts';
import { hashPassword, verifyPassword } from '../auth/password.ts';
import { issueRefreshToken, rotateRefreshToken } from '../auth/tokens.ts';
import { LOGIN_RATE_LIMIT } from '../config.ts';
import type { Db } from '../db/db.ts';
import { users } from '../db/schema.ts';
import { AppError, pgErrorCode } from '../errors.ts';

interface Credentials {
  email: string;
  password: string;
}

const credentialsSchema = {
  type: 'object',
  required: ['email', 'password'],
  additionalProperties: false,
  properties: {
    email: { type: 'string', format: 'email', maxLength: 254 },
    password: { type: 'string', minLength: 8, maxLength: 128 },
  },
} as const;

const loginSchema = {
  type: 'object',
  required: ['email', 'password'],
  additionalProperties: false,
  properties: {
    email: { type: 'string', minLength: 1, maxLength: 254 },
    password: { type: 'string', minLength: 1, maxLength: 128 },
  },
} as const;

/** Что о пользователе можно отдавать наружу. Всё остальное (passwordHash!) сериализатор отбросит. */
const publicUserSchema = {
  type: 'object',
  properties: {
    id: { type: 'integer' },
    email: { type: 'string' },
    role: { type: 'string' },
  },
} as const;

export async function authRoutes(app: FastifyInstance, { db }: { db: Db }): Promise<void> {
  // Хэш-пустышка: для несуществующего email тоже считаем scrypt, чтобы время ответа не выдавало,
  // какие email зарегистрированы.
  const dummyHash = await hashPassword('dummy-password');

  app.post<{ Body: Credentials }>(
    '/auth/register',
    { schema: { body: credentialsSchema, response: { 201: publicUserSchema } } },
    async (request, reply) => {
      const email = request.body.email.toLowerCase();
      const passwordHash = await hashPassword(request.body.password);
      try {
        const [user] = await db.insert(users).values({ email, passwordHash }).returning();
        return reply.code(201).send(user);
      } catch (err) {
        // UNIQUE в базе — единственная надёжная проверка: SELECT перед INSERT не спасает от гонки.
        if (pgErrorCode(err) === '23505') throw new AppError(409, 'EMAIL_TAKEN', 'Этот email уже зарегистрирован');
        throw err;
      }
    },
  );

  // Подбор пароля упирается в лимит: LOGIN_RATE_LIMIT.max попыток с IP за окно.
  app.post<{ Body: Credentials }>('/auth/login', { config: { rateLimit: LOGIN_RATE_LIMIT }, schema: { body: loginSchema } }, async (request) => {
    const [user] = await db.select().from(users).where(eq(users.email, request.body.email.toLowerCase()));
    const ok = await verifyPassword(request.body.password, user?.passwordHash ?? dummyHash);
    // Один ответ на «нет такого email» и «не тот пароль».
    if (!user || !ok) throw new AppError(401, 'UNAUTHORIZED', 'Неверный email или пароль');

    const accessToken = app.jwt.sign({ sub: user.id, email: user.email, role: user.role });
    const refreshToken = await issueRefreshToken(db, user.id);
    return { accessToken, refreshToken };
  });

  // Обмен refresh-токена на новую пару. Вся логика ротации — в rotateRefreshToken (src/auth/tokens.ts).
  app.post<{ Body: { refreshToken: string } }>(
    '/auth/refresh',
    {
      schema: {
        body: {
          type: 'object',
          required: ['refreshToken'],
          additionalProperties: false,
          properties: { refreshToken: { type: 'string', minLength: 1, maxLength: 200 } },
        },
      },
    },
    async (request) => {
      const userId = await rotateRefreshToken(db, request.body.refreshToken);
      const [user] = await db.select().from(users).where(eq(users.id, userId));
      if (!user) throw new AppError(401, 'UNAUTHORIZED', 'Refresh-токен недействителен');
      const accessToken = app.jwt.sign({ sub: user.id, email: user.email, role: user.role });
      return { accessToken, refreshToken: await issueRefreshToken(db, user.id) };
    },
  );

  // Кто я? Защищённый маршрут: onRequest: authenticate — образец для остальных.
  app.get('/auth/me', { onRequest: authenticate }, async (request) => request.user);
}
