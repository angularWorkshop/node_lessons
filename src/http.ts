import type { IncomingMessage } from 'node:http';
import { HttpError } from './router.ts';

export const BODY_LIMIT = 1024 * 1024; // 1 МБ

/**
 * Читает и разбирает JSON-тело запроса.
 * - Content-Type должен быть application/json (параметры вроде charset допустимы) → иначе 415;
 * - тело больше limit байт → 413 (не дочитываем его до конца и не копим в памяти);
 * - пустое тело или невалидный JSON → 400 INVALID_JSON.
 */
export async function readJson(req: IncomingMessage, limit = BODY_LIMIT): Promise<unknown> {
  const type = (req.headers['content-type'] ?? '').split(';')[0]!.trim().toLowerCase();
  if (type !== 'application/json') {
    throw new HttpError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Content-Type must be application/json');
  }

  const declared = Number(req.headers['content-length']);
  if (Number.isFinite(declared) && declared > limit) {
    throw new HttpError(413, 'PAYLOAD_TOO_LARGE', `Body must not exceed ${limit} bytes`);
  }

  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > limit) {
      throw new HttpError(413, 'PAYLOAD_TOO_LARGE', `Body must not exceed ${limit} bytes`);
    }
    chunks.push(chunk as Buffer);
  }

  const text = Buffer.concat(chunks).toString('utf8');
  if (text.trim() === '') throw new HttpError(400, 'INVALID_JSON', 'Request body is empty');
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, 'INVALID_JSON', 'Request body is not valid JSON');
  }
}

/** id из пути: только положительное целое без ведущих нулей, иначе 400. */
export function parseId(raw: string | undefined): number {
  if (!raw || !/^[1-9]\d{0,9}$/.test(raw)) {
    throw new HttpError(400, 'VALIDATION', 'Invalid id', [{ field: 'id', message: 'must be a positive integer' }]);
  }
  return Number(raw);
}
