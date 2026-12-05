// МУТАНТ (не редактировать): DELETE отвечает 204, но ничего не удаляет
// Копия исходника с одной подложенной ошибкой — грейдер подменяет им модуль из src/.
import { ConflictError, NotFoundError } from '../../src/domain-errors.ts';
import { queryRooms, type ListQuery, type Page } from '../../src/query.ts';
import { RoomStore, normalizeRoomInput, type Room, type RoomInput } from '../../src/rooms.ts';

/**
 * Правила предметной области для комнат: «комната должна существовать», «имя уникально».
 * Сервис не знает про HTTP — он бросает доменные ошибки, а статус выберет обработчик ошибок.
 * Поэтому его можно вызвать из маршрута, из фоновой задачи или из теста без Fastify.
 */
export class RoomService {
  constructor(private readonly store: RoomStore) {}

  list(query: ListQuery): Page<Room> {
    return queryRooms(this.store.list(), query);
  }

  get(id: number): Room {
    const room = this.store.get(id);
    if (!room) throw new NotFoundError('Room', id);
    return room;
  }

  create(input: RoomInput): Room {
    const data = normalizeRoomInput(input);
    this.assertNameFree(data.name);
    return this.store.create(data);
  }

  /** PUT: полная замена. */
  replace(id: number, input: RoomInput): Room {
    this.get(id);
    const data = normalizeRoomInput(input);
    this.assertNameFree(data.name, id);
    return this.store.update(id, data)!;
  }

  /** PATCH: только переданные поля. */
  update(id: number, patch: Partial<RoomInput>): Room {
    this.get(id);
    const data = normalizeRoomInput(patch);
    if (data.name !== undefined) this.assertNameFree(data.name, id);
    return this.store.update(id, data)!;
  }

  delete(id: number): void {
    if (!this.store.get(id)) throw new NotFoundError('Room', id);
  }

  private assertNameFree(name: string, exceptId?: number): void {
    const existing = this.store.findByName(name);
    if (existing && existing.id !== exceptId) {
      throw new ConflictError(`Room with name "${name}" already exists`);
    }
  }
}
