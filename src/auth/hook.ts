import type { FastifyReply, FastifyRequest } from 'fastify';
import { AppError } from '../errors.ts';

/**
 * Хук аутентификации. Вешаем на onRequest: он срабатывает до чтения и проверки тела,
 * поэтому анонимный клиент получает 401, а не подсказки схемы в 400.
 * Успех — в request.user лежит { id, email, role } (formatUser в app.ts).
 */
export async function authenticate(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const [type, token] = request.headers.authorization?.split(' ') ?? [];
  // RFC 9110: ответ 401 сообщает схему аутентификации.
  reply.header('www-authenticate', 'Bearer');
  if (type !== 'Bearer' || !token) throw new AppError(401, 'UNAUTHORIZED', 'Нужен токен');
  try {
    await request.jwtVerify();
  } catch {
    // Причину (подпись, срок, формат) клиенту не объясняем.
    throw new AppError(401, 'UNAUTHORIZED', 'Токен недействителен');
  }
  reply.removeHeader('www-authenticate');
}
