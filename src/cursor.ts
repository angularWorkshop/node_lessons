import { badRequest } from './errors.ts';

/**
 * Курсор keyset-пагинации — непрозрачная для клиента строка: base64url(JSON значений ключа сортировки).
 * Брони: [startsAt ISO, id], комнаты: [id]. Клиент не должен разбирать курсор — только вернуть его.
 */
export function encodeCursor(values: (string | number)[]): string {
  return Buffer.from(JSON.stringify(values)).toString('base64url');
}

export function decodeCursor(raw: string): unknown[] {
  try {
    const value = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    if (Array.isArray(value)) return value;
  } catch {}
  throw badRequest('Некорректный курсор', [{ field: 'cursor', message: 'must be a value from nextCursor' }]);
}

const isId = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0;

export function decodeIdCursor(raw: string): number {
  const [id, ...rest] = decodeCursor(raw);
  if (!isId(id) || rest.length) throw badRequest('Некорректный курсор', [{ field: 'cursor', message: 'must be a value from nextCursor' }]);
  return id;
}

export function decodeTimeCursor(raw: string): { startsAt: string; id: number } {
  const [startsAt, id, ...rest] = decodeCursor(raw);
  if (typeof startsAt !== 'string' || Number.isNaN(Date.parse(startsAt)) || !isId(id) || rest.length) {
    throw badRequest('Некорректный курсор', [{ field: 'cursor', message: 'must be a value from nextCursor' }]);
  }
  return { startsAt, id };
}
