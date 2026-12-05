import type { FastifyInstance } from 'fastify';
import Type, { type Static } from 'typebox';
import { AppError } from './errors.ts';

/**
 * Минимальная аутентификация для этого упражнения: один демо-пользователь и фиксированный токен.
 * Настоящие хэши паролей и JWT — в S6; здесь важно только то, что пароли и токены проходят через логи.
 */
const DEMO_USER = { email: 'admin@example.com', password: 'correct horse battery staple' };
export const DEMO_TOKEN = 'demo-token-5f2b9c';

const Credentials = Type.Object(
  {
    email: Type.String({ minLength: 3, maxLength: 200 }),
    password: Type.String({ minLength: 8, maxLength: 200 }),
  },
  { additionalProperties: false },
);
type Credentials = Static<typeof Credentials>;

const invalidCredentials = () => new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post<{ Body: Credentials }>('/auth/login', { schema: { body: Credentials } }, async (request) => {
    const { email, password } = request.body;
    if (email !== DEMO_USER.email || password !== DEMO_USER.password) {
      // Для разбора инцидентов логируем, кто пытался войти. Пароль сюда попадать не должен.
      request.log.warn({ body: request.body }, 'login failed');
      throw invalidCredentials();
    }
    return { accessToken: DEMO_TOKEN };
  });

  app.post<{ Body: Credentials }>('/auth/register', { schema: { body: Credentials } }, async (request, reply) => {
    request.log.info({ user: request.body }, 'user registered');
    return reply.code(201).send({ email: request.body.email });
  });

  app.get('/me', async (request) => {
    if (request.headers.authorization !== `Bearer ${DEMO_TOKEN}`) {
      throw new AppError(401, 'UNAUTHORIZED', 'Missing or invalid token');
    }
    return { email: DEMO_USER.email };
  });
}
