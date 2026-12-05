import type { FastifyInstance } from 'fastify';
import { hashPassword } from '../auth/password.ts';
import type { Db } from '../db/db.ts';
import { users } from '../db/schema.ts';
import { AppError, pgErrorCode } from '../errors.ts';

export async function authRoutes(app: FastifyInstance, { db }: { db: Db }): Promise<void> {
  // TODO: POST /auth/register { email, password }
  //  - схема тела: оба поля обязательны, email — format: 'email', пароль 8–128 символов, лишние поля → 400;
  //  - email приводим к нижнему регистру, пароль — только через hashPassword;
  //  - 201 и { id, email, role } — без passwordHash (схема ответа или явный выбор полей);
  //  - занятый email → 409 EMAIL_TAKEN. Ловим нарушение UNIQUE (pgErrorCode(err) === '23505'),
  //    а не «SELECT, потом INSERT»: два параллельных запроса оба пройдут SELECT.
  app.post('/auth/register', async () => {
    throw new AppError(501, 'NOT_IMPLEMENTED', 'TODO: регистрация');
  });
}
