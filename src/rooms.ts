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

  // Сортировка: ?sort=name, ?sort=-capacity… Коллега добавил её на скорую руку.
  // TODO: значение попадает в ORDER BY как есть — это снова инъекция, а параметр $1 здесь не поможет.
  const sort = query.sort ?? 'id';
  const orderBy = sort.startsWith('-') ? `${sort.slice(1)} DESC` : sort;

  // total — с теми же условиями, но без limit/offset: копия params, пока они туда не добавлены.
  const count = await db.query<{ total: number }>(`SELECT count(*)::int AS total FROM rooms ${whereSql}`, [...params]);
  const { rows } = await db.query<Room>(
    `SELECT id, name, capacity FROM rooms ${whereSql} ORDER BY ${orderBy} LIMIT ${param(query.limit)} OFFSET ${param(query.offset)}`,
    params,
  );
  return { items: rows, total: count.rows[0]!.total, limit: query.limit, offset: query.offset };
}
