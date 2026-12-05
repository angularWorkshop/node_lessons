import type { IncomingMessage } from 'node:http';
import { HttpError } from './router.ts';

export const BODY_LIMIT = 1024 * 1024; // 1 МБ

/**
 * Читает и разбирает JSON-тело запроса.
 *
 * TODO: эта версия верит клиенту во всём. Нужно (подробно — README.md):
 * - Content-Type должен быть application/json (параметры вроде '; charset=utf-8' допустимы),
 *   иначе throw new HttpError(415, 'UNSUPPORTED_MEDIA_TYPE', …);
 * - тело больше limit байт → HttpError(413, 'PAYLOAD_TOO_LARGE', …) — проверяйте и заголовок
 *   Content-Length, и реальный размер по ходу чтения, не копя лишнего;
 * - пустое тело или невалидный JSON → HttpError(400, 'INVALID_JSON', …).
 */
export async function readJson(req: IncomingMessage, limit = BODY_LIMIT): Promise<unknown> {
  void limit;
  let text = '';
  for await (const chunk of req) text += chunk;
  return JSON.parse(text);
}

/** id из пути: только положительное целое без ведущих нулей, иначе 400. Готово. */
export function parseId(raw: string | undefined): number {
  if (!raw || !/^[1-9]\d{0,9}$/.test(raw)) {
    throw new HttpError(400, 'VALIDATION', 'Invalid id', [{ field: 'id', message: 'must be a positive integer' }]);
  }
  return Number(raw);
}
