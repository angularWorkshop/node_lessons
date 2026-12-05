import { HttpError } from './errors.ts';

/** id из пути: только положительное целое без ведущих нулей, иначе 400. */
export function parseId(raw: string | undefined): number {
  if (!raw || !/^[1-9]\d{0,9}$/.test(raw)) {
    throw new HttpError(400, 'VALIDATION', 'Invalid id', [{ field: 'id', message: 'must be a positive integer' }]);
  }
  return Number(raw);
}

/** Query-строка запроса как URLSearchParams — parseListQuery из S2 работает с ней. */
export function searchParams(url: string): URLSearchParams {
  const i = url.indexOf('?');
  return new URLSearchParams(i === -1 ? '' : url.slice(i + 1));
}
