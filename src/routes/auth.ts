import type { FastifyInstance } from 'fastify';
import { hashPassword } from '../auth/password.ts';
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
}
