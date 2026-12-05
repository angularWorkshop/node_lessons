import type { Db } from './db.ts';
import { mapDbError } from './errors.ts';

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

/** Запрос на запись: ошибку ограничения превращаем в AppError через mapDbError. */
async function write<T>(db: Db, sql: string, params: unknown[]): Promise<T[]> {
  try {
    return (await db.query<T>(sql, params)).rows;
  } catch (err) {
    throw mapDbError(err);
  }
}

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

/** INSERT … RETURNING: одна поездка в базу, и сразу видно, что она записала (id, значения по умолчанию). */
export async function createRoom(db: Db, input: RoomInput): Promise<Room> {
  const rows = await write<Room>(
    db,
    `INSERT INTO rooms (name, capacity, equipment)
     VALUES ($1, $2, COALESCE($3::text[], '{}'))
     RETURNING ${COLUMNS}`,
    [input.name, input.capacity, input.equipment ?? null],
  );
  return rows[0];
}

/**
 * Частичный UPDATE (PATCH): не переданное поле остаётся как было — COALESCE($n, колонка).
 * Нет такой комнаты — RETURNING не вернёт строк, отдаём null.
 */
export async function updateRoom(db: Db, id: number, patch: Partial<RoomInput>): Promise<Room | null> {
  const rows = await write<Room>(
    db,
    `UPDATE rooms
        SET name      = COALESCE($2::text, name),
            capacity  = COALESCE($3::int, capacity),
            equipment = COALESCE($4::text[], equipment)
      WHERE id = $1
     RETURNING ${COLUMNS}`,
    [id, patch.name ?? null, patch.capacity ?? null, patch.equipment ?? null],
  );
  return rows[0] ?? null;
}

/**
 * Upsert по имени (как PUT в S2): нет комнаты — вставляем, есть — заменяем вместимость и оборудование.
 * EXCLUDED — строка, которую пытались вставить. xmax = 0 у только что вставленной версии строки,
 * поэтому (xmax = 0) отличает вставку от обновления в том же запросе.
 */
export async function upsertRoom(db: Db, input: RoomInput): Promise<{ room: Room; created: boolean }> {
  const rows = await write<Room & { created: boolean }>(
    db,
    `INSERT INTO rooms (name, capacity, equipment)
     VALUES ($1, $2, COALESCE($3::text[], '{}'))
     ON CONFLICT (name) DO UPDATE
        SET capacity  = EXCLUDED.capacity,
            equipment = EXCLUDED.equipment
     RETURNING ${COLUMNS}, (xmax = 0) AS created`,
    [input.name, input.capacity, input.equipment ?? null],
  );
  const { created, ...room } = rows[0];
  return { room, created };
}

/** DELETE … RETURNING: удалённая строка или null, если удалять было нечего. */
export async function deleteRoom(db: Db, id: number): Promise<Room | null> {
  const { rows } = await db.query<Room>(`DELETE FROM rooms WHERE id = $1 RETURNING ${COLUMNS}`, [id]);
  return rows[0] ?? null;
}
