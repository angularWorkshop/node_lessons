import type { Db } from './db.ts';

export interface Room {
  id: number;
  name: string;
  capacity: number;
  equipment: string[];
}

export type SortKey = 'id' | '-id' | 'name' | '-name' | 'capacity' | '-capacity';

export interface ListQuery {
  minCapacity?: number;
  maxCapacity?: number;
  /** Комната должна иметь всё перечисленное. */
  equipment?: string[];
  /** Подстрока имени без учёта регистра. */
  q?: string;
  sort?: SortKey;
  limit?: number;
  offset?: number;
}

export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

const COLUMNS = 'id, name, capacity, equipment';

/** Пример параметризованного запроса: значения передаются только через $1, $2, … */
export async function getRoom(db: Db, id: number): Promise<Room | null> {
  const { rows } = await db.query<Room>(`SELECT ${COLUMNS} FROM rooms WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

/**
 * ORDER BY нельзя передать параметром ($1), его можно только вставить в текст запроса.
 * Поэтому значение берём из белого списка, а не из ввода пользователя.
 * TODO: заполни остальные ключи. При равенстве основного ключа добивай по id.
 */
const ORDER_BY: Record<SortKey, string> = {
  id: 'id',
  '-id': 'id DESC',
  name: 'id', // TODO
  '-name': 'id', // TODO
  capacity: 'id', // TODO
  '-capacity': 'id', // TODO
};

export async function listRooms(db: Db, query: ListQuery = {}): Promise<Page<Room>> {
  const limit = query.limit ?? 20;
  const offset = query.offset ?? 0;

  // TODO: фильтры minCapacity, maxCapacity, equipment (все перечисленные), q (ILIKE) — в WHERE, значения через $N.
  // TODO: LIMIT и OFFSET — тоже параметрами.
  // TODO: total — сколько комнат прошло фильтр (до пагинации).
  const { rows } = await db.query<Room>(`SELECT ${COLUMNS} FROM rooms ORDER BY ${ORDER_BY[query.sort ?? 'id']}`);
  return { items: rows, total: rows.length, limit, offset };
}
