import { createHash } from 'node:crypto';
import type { FastifyInstance } from 'fastify';

/** Сильный ETag: хэш байтов тела в кавычках. Одинаковое тело — одинаковый ETag. */
export function computeEtag(payload: string | Buffer): string {
  return `"${createHash('sha1').update(payload).digest('base64url')}"`;
}

/**
 * Совпадает ли If-None-Match с ETag. Слабое сравнение (RFC 9110): префикс W/ не важен.
 * Заголовок может содержать список через запятую или '*' (любая версия).
 */
export function etagMatches(ifNoneMatch: string | undefined, etag: string): boolean {
  if (!ifNoneMatch) return false;
  if (ifNoneMatch.trim() === '*') return true;
  const strip = (tag: string) => tag.trim().replace(/^W\//, '');
  return ifNoneMatch.split(',').some((tag) => strip(tag) === strip(etag));
}

/**
 * Условные GET: на каждый успешный GET-ответ — ETag и Cache-Control: no-cache (храни, но спрашивай).
 * Клиент присылает If-None-Match — если версия та же, отвечаем 304 без тела.
 */
export function registerEtag(app: FastifyInstance): void {
  app.addHook('onSend', async (request, reply, payload) => {
    if (request.method !== 'GET' || reply.statusCode !== 200) return payload;
    if (typeof payload !== 'string' && !Buffer.isBuffer(payload)) return payload;

    const etag = computeEtag(payload);
    reply.header('etag', etag);
    reply.header('cache-control', 'private, no-cache');

    if (etagMatches(request.headers['if-none-match'], etag)) {
      reply.code(304);
      return '';
    }
    return payload;
  });
}
