import { and, asc, count, desc, eq, gte, ilike, type SQL } from 'drizzle-orm';
import type { Orm } from './db.ts';
import { badRequest, conflict, pgCode } from './errors.ts';
import { rooms } from './schema.ts';
import { escapeLike, type NewRoom, type Page, type Room, type RoomsQuery } from './rooms.ts';

/**
 * Контракт репозитория комнат — то, что нужно приложению. Pick от класса: тип не расходится
 * с реализацией, а тесты могут подложить любой объект с этими методами.
 */
export type RoomsRepo = Pick<RoomsRepository, 'list' | 'findById' | 'create' | 'delete'>;

/**
 * Whitelist сортировок, как в topic-21, только значения — выражения Drizzle, а не строки SQL.
 * При равенстве — по id, чтобы порядок не «плавал» между страницами.
 */
export const ROOM_ORDER = new Map<string, SQL[]>([
  ['id', [asc(rooms.id)]],
  ['-id', [desc(rooms.id)]],
  ['name', [asc(rooms.name), asc(rooms.id)]],
  ['-name', [desc(rooms.name), asc(rooms.id)]],
  ['capacity', [asc(rooms.capacity), asc(rooms.id)]],
  ['-capacity', [desc(rooms.capacity), asc(rooms.id)]],
]);

/**
 * Репозиторий комнат на Drizzle. Публичные методы и их поведение — те же, что у версии
 * на сыром SQL из topic-23: приложение и тесты не заметили замену.
 * Значения Drizzle всегда передаёт параметрами ($1, $2…) — инъекции через них не будет.
 */
export class RoomsRepository {
  constructor(private readonly orm: Orm) {}

  async list(query: RoomsQuery): Promise<Page<Room>> {
    const orderBy = ROOM_ORDER.get(query.sort ?? 'id');
    if (orderBy === undefined) {
      throw badRequest('Invalid query parameters', [
        { field: 'sort', message: `must be one of ${[...ROOM_ORDER.keys()].join(', ')}` },
      ]);
    }

    // and() пропускает undefined: нет фильтра — нет условия.
    const where = and(
      query.q ? ilike(rooms.name, `%${escapeLike(query.q)}%`) : undefined,
      query.minCapacity !== undefined ? gte(rooms.capacity, query.minCapacity) : undefined,
    );

    const [{ total }] = await this.orm.select({ total: count() }).from(rooms).where(where);
    const items = await this.orm
      .select()
      .from(rooms)
      .where(where)
      .orderBy(...orderBy)
      .limit(query.limit)
      .offset(query.offset);
    return { items, total, limit: query.limit, offset: query.offset };
  }

  async findById(id: number): Promise<Room | null> {
    const [room] = await this.orm.select().from(rooms).where(eq(rooms.id, id));
    return room ?? null;
  }

  async create(input: NewRoom): Promise<Room> {
    try {
      const [room] = await this.orm.insert(rooms).values(input).returning();
      return room!;
    } catch (err) {
      // Drizzle заворачивает ошибку Postgres в DrizzleQueryError, исходная — в cause.
      if (pgCode(err) === '23505') throw conflict(`Room "${input.name}" already exists`);
      throw err;
    }
  }

  async delete(id: number): Promise<boolean> {
    const deleted = await this.orm.delete(rooms).where(eq(rooms.id, id)).returning({ id: rooms.id });
    return deleted.length > 0;
  }
}
