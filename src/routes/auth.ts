import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { currentUser } from '../auth/guard.ts';
import { signToken } from '../auth/jwt.ts';
import { DUMMY_HASH, hashPassword, verifyPassword } from '../auth/password.ts';
import { pgCode, type Db } from '../db/client.ts';
import { users } from '../db/schema.ts';
import { conflict, notFound, unauthorized } from '../errors.ts';

const credentials = {
  type: 'object',
  required: ['email', 'password'],
  additionalProperties: false,
  properties: {
    email: { type: 'string', format: 'email', maxLength: 254 },
    password: { type: 'string', minLength: 8, maxLength: 72 },
  },
} as const;

const userSchema = {
  type: 'object',
  properties: { id: { type: 'integer' }, email: { type: 'string' }, role: { type: 'string', enum: ['user', 'admin'] } },
} as const;

const publicUser = { id: users.id, email: users.email, role: users.role };

export function authRoutes(app: FastifyInstance, db: Db, secret: string): void {
  app.post<{ Body: { email: string; password: string } }>(
    '/auth/register',
    {
      config: { public: true },
      schema: { tags: ['auth'], body: credentials, response: { 201: userSchema } },
    },
    async (request, reply) => {
      const email = request.body.email.toLowerCase();
      try {
        const [user] = await db
          .insert(users)
          .values({ email, passwordHash: await hashPassword(request.body.password) })
          .returning(publicUser);
        return reply.code(201).send(user);
      } catch (err) {
        if (pgCode(err) === '23505') throw conflict('Пользователь с таким email уже есть');
        throw err;
      }
    },
  );

  app.post<{ Body: { email: string; password: string } }>(
    '/auth/login',
    {
      config: { public: true },
      schema: {
        tags: ['auth'],
        // При входе длину пароля не проверяем: неверный пароль — это 401, а не 400.
        body: { ...credentials, properties: { email: { type: 'string', maxLength: 254 }, password: { type: 'string', maxLength: 1024 } } },
        response: { 200: { type: 'object', properties: { accessToken: { type: 'string' } } } },
      },
    },
    async (request) => {
      const [user] = await db.select().from(users).where(eq(users.email, request.body.email.toLowerCase()));
      // Одинаковый ответ (и примерно одинаковое время) для «нет такого email» и «не тот пароль».
      const ok = await verifyPassword(request.body.password, user?.passwordHash ?? DUMMY_HASH);
      if (!user || !ok) throw unauthorized('Неверный email или пароль');
      return { accessToken: signToken({ sub: user.id, role: user.role }, secret) };
    },
  );

  app.get('/auth/me', { schema: { tags: ['auth'], security: [{ bearerAuth: [] }], response: { 200: userSchema } } }, async (request) => {
    const [user] = await db.select(publicUser).from(users).where(eq(users.id, currentUser(request).id));
    if (!user) throw notFound('Пользователь не найден');
    return user;
  });
}

/** Админ из настроек: создаётся при старте, если его ещё нет (повторный старт ничего не меняет). */
export async function seedAdmin(db: Db, admin: { email: string; password: string } | undefined): Promise<void> {
  if (!admin) return;
  await db
    .insert(users)
    .values({ email: admin.email.toLowerCase(), passwordHash: await hashPassword(admin.password), role: 'admin' })
    .onConflictDoNothing({ target: users.email });
}
