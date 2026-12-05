import type { Room } from './rooms.ts';

export const SORT_KEYS = ['id', '-id', 'name', '-name', 'capacity', '-capacity'] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export interface ListQuery {
  minCapacity?: number;
  maxCapacity?: number;
  equipment: string[];
  q?: string;
  sort: SortKey;
  limit: number;
  offset: number;
}

export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

/**
 * Разбирает query-параметры GET /rooms — пока «доверчиво»: корректные значения превращаются в числа
 * и списки, а кривые просто игнорируются. Строгая проверка — в следующем упражнении темы.
 */
export function parseListQuery(params: URLSearchParams): ListQuery {
  const int = (key: string, fallback?: number): number | undefined => {
    const raw = params.get(key);
    return raw !== null && /^\d+$/.test(raw) ? Number(raw) : fallback;
  };
  const sort = params.get('sort') ?? 'id';
  return {
    minCapacity: int('minCapacity'),
    maxCapacity: int('maxCapacity'),
    equipment: params.getAll('equipment').map((e) => e.trim()).filter(Boolean),
    q: params.get('q')?.trim() || undefined,
    sort: (SORT_KEYS as readonly string[]).includes(sort) ? (sort as SortKey) : 'id',
    limit: Math.min(int('limit', 20)!, 100) || 20,
    offset: int('offset', 0)!,
  };
}

/**
 * Применяет запрос к списку комнат.
 *
 * TODO: фильтр (вместимость включительно; ВСЁ оборудование из equipment; q — подстрока имени
 * без учёта регистра) → сортировка (минус = по убыванию; при равенстве — всегда по id по возрастанию)
 * → total = число ПОСЛЕ фильтра, но ДО пагинации → срез [offset, offset + limit).
 */
export function queryRooms(rooms: Room[], query: ListQuery): Page<Room> {
  return { items: rooms, total: rooms.length, limit: query.limit, offset: query.offset };
}
