import type { Room } from './rooms.ts';
import { HttpError } from './errors.ts';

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

const ALLOWED = new Set(['minCapacity', 'maxCapacity', 'equipment', 'q', 'sort', 'limit', 'offset']);
const REPEATABLE = new Set(['equipment']);

/**
 * Разбирает и проверяет query-параметры GET /rooms.
 * Строгий режим: неизвестный или повторённый параметр — 400. Так опечатка `?minCapasity=10`
 * не превращается молча в «фильтра нет», а сразу видна клиенту.
 */
export function parseListQuery(params: URLSearchParams): ListQuery {
  const issues: Array<{ field: string; message: string }> = [];

  for (const key of new Set(params.keys())) {
    if (!ALLOWED.has(key)) issues.push({ field: key, message: 'unknown query parameter' });
    else if (!REPEATABLE.has(key) && params.getAll(key).length > 1) {
      issues.push({ field: key, message: 'must be specified at most once' });
    }
  }

  const int = (key: string, min: number, max: number, fallback?: number): number | undefined => {
    const raw = params.get(key);
    if (raw === null) return fallback;
    if (!/^\d{1,9}$/.test(raw) || Number(raw) < min || Number(raw) > max) {
      issues.push({ field: key, message: `must be an integer ${min}..${max}` });
      return fallback;
    }
    return Number(raw);
  };

  const minCapacity = int('minCapacity', 1, 1000);
  const maxCapacity = int('maxCapacity', 1, 1000);
  const limit = int('limit', 1, 100, 20)!;
  const offset = int('offset', 0, 1_000_000, 0)!;

  if (minCapacity !== undefined && maxCapacity !== undefined && minCapacity > maxCapacity) {
    issues.push({ field: 'minCapacity', message: 'must not be greater than maxCapacity' });
  }

  const equipment = params.getAll('equipment').map((e) => e.trim());
  if (equipment.some((e) => e === '')) issues.push({ field: 'equipment', message: 'must not be empty' });

  const sortRaw = params.get('sort') ?? 'id';
  if (!(SORT_KEYS as readonly string[]).includes(sortRaw)) {
    issues.push({ field: 'sort', message: `must be one of ${SORT_KEYS.join(', ')}` });
  }

  const q = params.get('q')?.trim() || undefined;

  if (issues.length > 0) throw new HttpError(400, 'VALIDATION', 'Invalid query parameters', issues);
  return { minCapacity, maxCapacity, equipment, q, sort: sortRaw as SortKey, limit, offset };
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
