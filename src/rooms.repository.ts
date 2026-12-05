import type { Db } from './db.ts';
import type { NewRoom, Page, Room, RoomsQuery } from './rooms.ts';

/**
 * Репозиторий комнат: единственное место, где живёт SQL про rooms.
 * Наружу — методы на языке предметной области (найти, создать, удалить), а не строки SQL.
 *
 * TODO: перенеси сюда SQL из src/app.ts и src/rooms.ts, а обработчики переведи на репозиторий.
 */
export class RoomsRepository {
  constructor(private readonly db: Db) {}

  /** Страница комнат с фильтрами и сортировкой (бывший searchRooms). */
  async list(query: RoomsQuery): Promise<Page<Room>> {
    throw new Error('TODO: RoomsRepository.list');
  }

  /** Комната по id или null. */
  async findById(id: number): Promise<Room | null> {
    throw new Error('TODO: RoomsRepository.findById');
  }

  /** Создаёт комнату. Имя занято (23505) → AppError 409 CONFLICT. */
  async create(input: NewRoom): Promise<Room> {
    throw new Error('TODO: RoomsRepository.create');
  }

  /** Удаляет комнату: true — удалили, false — такой не было. */
  async delete(id: number): Promise<boolean> {
    throw new Error('TODO: RoomsRepository.delete');
  }
}
