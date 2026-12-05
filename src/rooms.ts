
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
