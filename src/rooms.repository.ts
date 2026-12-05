import { asc, desc, type SQL } from 'drizzle-orm';
import type { Orm } from './db.ts';
import { rooms } from './schema.ts';
import type { NewRoom, Page, Room, RoomsQuery } from './rooms.ts';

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
 * на сыром SQL из topic-23: приложение и тесты не должны заметить замену.
 *
 * TODO: реализуй методы запросами Drizzle (select/insert/delete), без db.query и строк SQL.
 */
export class RoomsRepository {
  constructor(private readonly orm: Orm) {}

  /**
   * Было: select … from rooms where name ilike '%' || $1 || '%' and capacity >= $2
   *       order by <whitelist> limit $3 offset $4 — и count(*) с тем же where.
   * Неизвестный sort → badRequest с полем sort; % и _ в q — буквально (escapeLike).
   */
  async list(query: RoomsQuery): Promise<Page<Room>> {
    throw new Error('TODO: RoomsRepository.list на Drizzle');
  }

  /** Было: select id, name, capacity from rooms where id = $1. Нет комнаты → null. */
  async findById(id: number): Promise<Room | null> {
    throw new Error('TODO: RoomsRepository.findById на Drizzle');
  }

  /** Было: insert … returning; 23505 → conflict(). Drizzle кладёт ошибку Postgres в cause — pgCode() её найдёт. */
  async create(input: NewRoom): Promise<Room> {
    throw new Error('TODO: RoomsRepository.create на Drizzle');
  }

  /** Было: delete … returning id. true — удалили, false — комнаты не было. */
  async delete(id: number): Promise<boolean> {
    throw new Error('TODO: RoomsRepository.delete на Drizzle');
  }
}
