import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';

export const REQUEST_ID_HEADER = 'x-request-id';

/** Допустимый входящий id: 1..64 символа из латиницы, цифр, точки, дефиса и подчёркивания. */
const VALID_ID = /^[A-Za-z0-9._-]{1,64}$/;

/**
 * Генератор id запроса для опции Fastify genReqId.
 * Пришёл корректный X-Request-Id (его поставил балансировщик или другой сервис) — используем его:
 * так один id проходит через всю цепочку сервисов. Иначе — новый UUID.
 * Чужому значению не доверяем вслепую: оно попадёт в логи и в заголовок ответа.
 */
export function genReqId(req: IncomingMessage): string {
  const raw = req.headers[REQUEST_ID_HEADER];
  const incoming = Array.isArray(raw) ? raw[0] : raw;
  return incoming !== undefined && VALID_ID.test(incoming) ? incoming : randomUUID();
}
