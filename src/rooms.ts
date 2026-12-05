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
 * При равенстве основного ключа добиваем по id, чтобы порядок был полным.
 */
const ORDER_BY: Record<SortKey, string> = {
  id: 'id',
  '-id': 'id DESC',
  name: 'name, id',
  '-name': 'name DESC, id',
  capacity: 'capacity, id',
  '-capacity': 'capacity DESC, id',
};

// Один статический WHERE: фильтр выключен, когда его параметр равен NULL.
const WHERE = `
  WHERE ($1::int    IS NULL OR capacity >= $1)
    AND ($2::int    IS NULL OR capacity <= $2)
    AND ($3::text[] IS NULL OR equipment @> $3)
    AND ($4::text   IS NULL OR name ILIKE '%' || $4 || '%')`;

export async function listRooms(db: Db, query: ListQuery = {}): Promise<Page<Room>> {
  const limit = query.limit ?? 20;
  const offset = query.offset ?? 0;
  const params = [
    query.minCapacity ?? null,
    query.maxCapacity ?? null,
    query.equipment?.length ? query.equipment : null,
    query.q ?? null,
  ];

  // total — отдельным запросом: count(*) OVER () на пустой странице не вернул бы ни одной строки.
  const counted = await db.query<{ total: number }>(`SELECT count(*)::int AS total FROM rooms ${WHERE}`, params);
  const { rows } = await db.query<Room>(
    `SELECT ${COLUMNS} FROM rooms ${WHERE} ORDER BY ${ORDER_BY[query.sort ?? 'id']} LIMIT $5 OFFSET $6`,
    [...params, limit, offset],
  );
  return { items: rows, total: counted.rows[0].total, limit, offset };
}

export interface RoomInput {
  name: string;
  capacity: number;
  /** Не передали — в базе окажется пустой массив. */
  equipment?: string[];
}

/**
 * TODO: INSERT … RETURNING — вставь комнату и верни строку, которую записала база.
 * equipment не передали — пустой массив.
 */
export async function createRoom(db: Db, input: RoomInput): Promise<Room> {
  throw new Error('TODO: createRoom');
}

/**
 * TODO: частичный UPDATE … RETURNING. Не переданное поле остаётся как было.
 * Комнаты с таким id нет — вернуть null.
 */
export async function updateRoom(db: Db, id: number, patch: Partial<RoomInput>): Promise<Room | null> {
  throw new Error('TODO: updateRoom');
}
