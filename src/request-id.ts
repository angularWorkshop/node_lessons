import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';

export const REQUEST_ID_HEADER = 'x-request-id';

/**
 * Генератор id запроса для опции Fastify genReqId.
 * TODO: пришёл корректный X-Request-Id (1..64 символа: латиница, цифры, '.', '_', '-') — вернуть его;
 *       иначе (нет заголовка, пустой, пробелы, кириллица, слишком длинный) — новый randomUUID().
 *       Заголовок может прийти массивом — бери первый элемент.
 */
export function genReqId(req: IncomingMessage): string {
  void req;
  return randomUUID();
}
