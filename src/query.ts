import type { Room } from './rooms.ts';
import { ValidationError } from './domain-errors.ts';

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

/** То, что приходит из query после схемы: числа уже числа, equipment — всегда массив. */
export interface ListQueryInput {
  minCapacity?: number;
  maxCapacity?: number;
  equipment?: string[];
  q?: string;
  sort?: SortKey;
  limit?: number;
  offset?: number;
}

/**
 * Типы, диапазоны, неизвестные и повторённые параметры проверила схема listQuerySchema.
 * Здесь — только то, что схема выразить не может: правило между двумя полями и нормализация.
 */
export function toListQuery(input: ListQueryInput): ListQuery {
  const { minCapacity, maxCapacity } = input;
  if (minCapacity !== undefined && maxCapacity !== undefined && minCapacity > maxCapacity) {
    throw new ValidationError('Invalid query parameters', [
      { field: 'minCapacity', message: 'must not be greater than maxCapacity' },
    ]);
  }
  return {
    minCapacity,
    maxCapacity,
    equipment: (input.equipment ?? []).map((e) => e.trim()),
    q: input.q?.trim() || undefined,
    sort: input.sort ?? 'id',
    limit: input.limit ?? 20,
    offset: input.offset ?? 0,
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
