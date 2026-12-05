import type { Db } from './db.ts';
import { badRequest } from './errors.ts';

export interface Room {
  id: number;
  name: string;
  capacity: number;
}

export type NewRoom = Omit<Room, 'id'>;

export interface RoomsQuery {
  q?: string;
  minCapacity?: number;
  /** id, name, capacity; минус в начале — по убыванию: ?sort=-capacity */
  sort?: string;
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
    sort: { type: 'string', maxLength: 100 },
    limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
    offset: { type: 'integer', minimum: 0, default: 0 },
  },
} as const;

/**
 * Whitelist сортировок: ключ — то, что присылает клиент, значение — наш фрагмент SQL.
 * ORDER BY нельзя параметризовать: ORDER BY $1 сортирует по константе, то есть никак.
 * Поэтому в SQL попадает только значение из этой таблицы, а не ввод пользователя.
 * Map, а не объект: у объекта есть ключи прототипа (constructor, toString…).
 * При равенстве — по id, иначе порядок «плавает» и страницы теряют или повторяют строки.
 */
export const ROOM_SORTS = new Map<string, string>([
  ['id', 'id'],
  ['-id', 'id DESC'],
  ['name', 'name, id'],
  ['-name', 'name DESC, id'],
  ['capacity', 'capacity, id'],
  ['-capacity', 'capacity DESC, id'],
]);

/** Экранирует \, % и _ — спецсимволы LIKE, чтобы они искались буквально. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

/**
 * Поиск комнат: q — подстрока имени без учёта регистра, minCapacity — вместимость от.
 * Текст SQL собирается только из наших фрагментов, все значения уходят параметрами $1, $2…
 */
export async function searchRooms(db: Db, query: RoomsQuery): Promise<Page<Room>> {
  const where: string[] = [];
  const params: unknown[] = [];
  // Кладёт значение в params и возвращает его номер-плейсхолдер: $1, $2…
  const param = (value: unknown) => {
    params.push(value);
    return `$${params.length}`;
  };

  if (query.q) where.push(`name ILIKE '%' || ${param(escapeLike(query.q))} || '%'`);
  if (query.minCapacity !== undefined) where.push(`capacity >= ${param(query.minCapacity)}`);
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const orderBy = ROOM_SORTS.get(query.sort ?? 'id');
  if (orderBy === undefined) {
    throw badRequest('Invalid query parameters', [
      { field: 'sort', message: `must be one of ${[...ROOM_SORTS.keys()].join(', ')}` },
    ]);
  }

  // total — с теми же условиями, но без limit/offset: копия params, пока они туда не добавлены.
  const count = await db.query<{ total: number }>(`SELECT count(*)::int AS total FROM rooms ${whereSql}`, [...params]);
  const { rows } = await db.query<Room>(
    `SELECT id, name, capacity FROM rooms ${whereSql} ORDER BY ${orderBy} LIMIT ${param(query.limit)} OFFSET ${param(query.offset)}`,
    params,
  );
  return { items: rows, total: count.rows[0]!.total, limit: query.limit, offset: query.offset };
}
