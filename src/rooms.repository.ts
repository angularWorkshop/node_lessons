import type { Db } from './db.ts';
import { badRequest, conflict, pgCode } from './errors.ts';
import { ROOM_SORTS, escapeLike, type NewRoom, type Page, type Room, type RoomsQuery } from './rooms.ts';

/**
 * Контракт репозитория комнат — то, что нужно приложению. Pick от класса: тип не расходится
 * с реализацией, а тесты могут подложить любой объект с этими методами.
 */
export type RoomsRepo = Pick<RoomsRepository, 'list' | 'findById' | 'create' | 'delete'>;

/**
 * Репозиторий комнат: единственное место, где живёт SQL про rooms.
 * Наружу — методы на языке предметной области (найти, создать, удалить), а не строки SQL.
 * Ошибки Postgres тоже переводятся здесь: обработчики не знают, что такое 23505.
 */
export class RoomsRepository {
  constructor(private readonly db: Db) {}

  /** Страница комнат с фильтрами и сортировкой (бывший searchRooms). */
  async list(query: RoomsQuery): Promise<Page<Room>> {
    const where: string[] = [];
    const params: unknown[] = [];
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

    const count = await this.db.query<{ total: number }>(`SELECT count(*)::int AS total FROM rooms ${whereSql}`, [...params]);
    const { rows } = await this.db.query<Room>(
      `SELECT id, name, capacity FROM rooms ${whereSql} ORDER BY ${orderBy} LIMIT ${param(query.limit)} OFFSET ${param(query.offset)}`,
      params,
    );
    return { items: rows, total: count.rows[0]!.total, limit: query.limit, offset: query.offset };
  }

  /** Комната по id или null. */
  async findById(id: number): Promise<Room | null> {
    const { rows } = await this.db.query<Room>('SELECT id, name, capacity FROM rooms WHERE id = $1', [id]);
    return rows[0] ?? null;
  }

  /** Создаёт комнату. Имя занято (23505) → AppError 409 CONFLICT. */
  async create(input: NewRoom): Promise<Room> {
    try {
      const { rows } = await this.db.query<Room>(
        'INSERT INTO rooms (name, capacity) VALUES ($1, $2) RETURNING id, name, capacity',
        [input.name, input.capacity],
      );
      return rows[0]!;
    } catch (err) {
      if (pgCode(err) === '23505') throw conflict(`Room "${input.name}" already exists`);
      throw err;
    }
  }

  /** Удаляет комнату: true — удалили, false — такой не было. */
  async delete(id: number): Promise<boolean> {
    const { rows } = await this.db.query('DELETE FROM rooms WHERE id = $1 RETURNING id', [id]);
    return rows.length > 0;
  }
}
