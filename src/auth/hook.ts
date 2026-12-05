import type { FastifyReply, FastifyRequest } from 'fastify';
import { AppError } from '../errors.ts';

/**
 * TODO: хук аутентификации для onRequest.
 *  - заголовок Authorization: Bearer <токен>; нет заголовка или схема не Bearer →
 *    401 UNAUTHORIZED «Нужен токен»;
 *  - токен проверяет request.jwtVerify() (подпись + exp); любая его ошибка →
 *    401 UNAUTHORIZED «Токен недействителен»;
 *  - у каждого 401 — заголовок WWW-Authenticate: Bearer;
 *  - успех: request.user = { id, email, role } (это уже делает formatUser в app.ts).
 */
export async function authenticate(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  // пока пропускаем всех
}
