import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { hashPassword, verifyPassword } from '../auth/password.ts';
import { issueRefreshToken } from '../auth/tokens.ts';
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

  // TODO: POST /auth/login { email, password } → 200 { accessToken, refreshToken }
  //  - тело: loginSchema (выше); пользователя ищем по email в нижнем регистре;
  //  - пароль — verifyPassword; если пользователя нет, всё равно сверь пароль с dummyHash;
  //  - нет пользователя ИЛИ неверный пароль → один и тот же 401 UNAUTHORIZED «Неверный email или пароль»;
  //  - accessToken = app.jwt.sign({ sub, email, role }) — срок 15 минут уже задан при регистрации плагина;
  //  - refreshToken = issueRefreshToken(db, user.id) из src/auth/tokens.ts.
  app.post('/auth/login', async () => {
    throw new AppError(501, 'NOT_IMPLEMENTED', 'TODO: логин');
  });
}
