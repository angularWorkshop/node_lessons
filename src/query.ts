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
 * и списки, а кривые просто игнорируются. TODO: сделать проверку строгой — см. README.md.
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

/** Фильтр → сортировка → total → срез страницы. Порядок важен: total считается ДО пагинации. */
export function queryRooms(rooms: Room[], query: ListQuery): Page<Room> {
  const needle = query.q?.toLowerCase();
  const filtered = rooms.filter(
    (r) =>
      (query.minCapacity === undefined || r.capacity >= query.minCapacity) &&
      (query.maxCapacity === undefined || r.capacity <= query.maxCapacity) &&
      query.equipment.every((e) => r.equipment.includes(e)) &&
      (needle === undefined || r.name.toLowerCase().includes(needle)),
  );

  const desc = query.sort.startsWith('-');
  const field = (desc ? query.sort.slice(1) : query.sort) as 'id' | 'name' | 'capacity';
  const sorted = filtered.sort((a, b) => {
    const cmp = field === 'name' ? a.name.localeCompare(b.name) : a[field] - b[field];
    // При равенстве — по id: без этого порядок «плавает», и страницы могут повторять/терять элементы.
    return (desc ? -cmp : cmp) || a.id - b.id;
  });

  return {
    items: sorted.slice(query.offset, query.offset + query.limit),
    total: filtered.length,
    limit: query.limit,
    offset: query.offset,
  };
}
