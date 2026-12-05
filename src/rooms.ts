import type { Db } from './db.ts';

export interface Room {
  id: number;
  name: string;
  capacity: number;
}

export type NewRoom = Omit<Room, 'id'>;

export interface RoomsQuery {
  q?: string;
  minCapacity?: number;
  limit: number;
  offset: number;
}

/** Конверт списка — как в S2: элементы страницы + total до пагинации. */
export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export const roomsQuerySchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    q: { type: 'string', maxLength: 100 },
    minCapacity: { type: 'integer', minimum: 1, maximum: 1000 },
    limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
    offset: { type: 'integer', minimum: 0, default: 0 },
  },
} as const;

/**
 * Поиск комнат: q — подстрока имени без учёта регистра, minCapacity — вместимость от.
 * TODO: запрос собирается склейкой строк — это SQL-инъекция. Переделай на параметры $1, $2…
 */
export async function searchRooms(db: Db, query: RoomsQuery): Promise<Page<Room>> {
  const where: string[] = [];
  if (query.q) where.push(`name ILIKE '%${query.q}%'`);
  if (query.minCapacity !== undefined) where.push(`capacity >= ${query.minCapacity}`);
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const { rows } = await db.query<Room>(
    `SELECT id, name, capacity FROM rooms ${whereSql} ORDER BY id LIMIT ${query.limit} OFFSET ${query.offset}`,
  );
  const count = await db.query<{ total: number }>(`SELECT count(*)::int AS total FROM rooms ${whereSql}`);
  return { items: rows, total: count.rows[0]!.total, limit: query.limit, offset: query.offset };
}
