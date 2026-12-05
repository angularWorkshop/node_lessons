import { ConflictError, NotFoundError } from './domain-errors.ts';
import { queryRooms, type ListQuery, type Page } from './query.ts';
import { RoomStore, normalizeRoomInput, type Room, type RoomInput } from './rooms.ts';

/**
 * Правила предметной области для комнат: «комната должна существовать», «имя уникально».
 * Сервис не знает про HTTP — он бросает доменные ошибки, а статус выберет обработчик ошибок.
 *
 * TODO: перенеси сюда логику из маршрутов src/routes/rooms.ts:
 *  - нет комнаты → throw new NotFoundError('Room', id)  (сообщение «Room 99 not found»);
 *  - имя занято другой комнатой (без учёта регистра) → throw new ConflictError(`Room with name "${name}" already exists`);
 *  - create/replace/update нормализуют вход через normalizeRoomInput.
 */
export class RoomService {
  constructor(private readonly store: RoomStore) {}

  list(query: ListQuery): Page<Room> {
    return queryRooms(this.store.list(), query);
  }

  get(id: number): Room {
    throw new Error(`TODO: RoomService.get(${id})`);
  }

  create(input: RoomInput): Room {
    throw new Error(`TODO: RoomService.create(${input.name})`);
  }

  /** PUT: полная замена. */
  replace(id: number, input: RoomInput): Room {
    throw new Error(`TODO: RoomService.replace(${id}, ${input.name})`);
  }

  /** PATCH: только переданные поля. */
  update(id: number, patch: Partial<RoomInput>): Room {
    throw new Error(`TODO: RoomService.update(${id}, ${JSON.stringify(patch)})`);
  }

  delete(id: number): void {
    throw new Error(`TODO: RoomService.delete(${id})`);
  }
}

// Пригодятся в реализации:
void ConflictError;
void NotFoundError;
void normalizeRoomInput;
