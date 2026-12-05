import { ValidationFailedException } from './validation.ts';

/**
 * Курсор keyset-пагинации — непрозрачная строка: base64url(JSON значений ключа сортировки).
 * Брони: [startsAt ISO, id], комнаты: [id].
 */
export function encodeCursor(values: (string | number)[]): string {
  return Buffer.from(JSON.stringify(values)).toString('base64url');
}

const invalid = () => new ValidationFailedException([{ field: 'cursor', message: 'must be a value from nextCursor' }], 'Некорректный курсор');
const isId = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0;

function decode(raw: string): unknown[] {
  try {
    const value = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    if (Array.isArray(value)) return value;
  } catch {}
  throw invalid();
}

export function decodeIdCursor(raw: string): number {
  const [id, ...rest] = decode(raw);
  if (!isId(id) || rest.length) throw invalid();
  return id;
}

export function decodeTimeCursor(raw: string): { startsAt: string; id: number } {
  const [startsAt, id, ...rest] = decode(raw);
  if (typeof startsAt !== 'string' || Number.isNaN(Date.parse(startsAt)) || !isId(id) || rest.length) throw invalid();
  return { startsAt, id };
}
