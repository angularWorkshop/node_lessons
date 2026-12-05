/** Позиция в списке броней: последняя показанная бронь (её начало и id). */
export interface BookingCursor {
  startsAt: Date;
  id: number;
}

/**
 * Курсор для клиента — непрозрачная строка: base64url от [startsAt, id].
 * Клиент не собирает её сам, а возвращает ту, что получил в nextCursor.
 */
export function encodeCursor(cursor: BookingCursor): string {
  return Buffer.from(JSON.stringify([cursor.startsAt.toISOString(), cursor.id])).toString('base64url');
}

/** Разбирает курсор; любой мусор → null (обработчик ответит 400). */
export function decodeCursor(raw: string): BookingCursor | null {
  try {
    const value: unknown = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    if (!Array.isArray(value) || value.length !== 2) return null;
    const [startsAt, id] = value as [unknown, unknown];
    if (typeof startsAt !== 'string' || !Number.isInteger(id) || (id as number) < 1) return null;
    const date = new Date(startsAt);
    if (Number.isNaN(date.getTime())) return null;
    return { startsAt: date, id: id as number };
  } catch {
    return null;
  }
}
