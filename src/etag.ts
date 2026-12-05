import type { FastifyInstance } from 'fastify';

/** TODO: сильный ETag — хэш байтов тела (node:crypto) в двойных кавычках. */
export function computeEtag(payload: string | Buffer): string {
  void payload;
  throw new Error('Not implemented');
}

/**
 * TODO: совпадает ли If-None-Match с ETag. Слабое сравнение: префикс W/ не важен.
 * Заголовок может содержать список через запятую или '*' (любая версия).
 */
export function etagMatches(ifNoneMatch: string | undefined, etag: string): boolean {
  void [ifNoneMatch, etag];
  return false;
}

/**
 * TODO: хук onSend — для GET с кодом 200: ETag + Cache-Control: private, no-cache;
 * If-None-Match совпал — код 304 и пустое тело.
 */
export function registerEtag(app: FastifyInstance): void {
  void app;
}
