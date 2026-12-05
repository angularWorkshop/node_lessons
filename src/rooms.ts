import { HttpError } from './router.ts';

export interface Room {
  id: number;
  name: string;
  capacity: number;
  equipment: string[];
}

export type RoomInput = Omit<Room, 'id'>;

/** Хранилище комнат в памяти. В S4–S5 его место займёт Postgres. */
export class RoomStore {
  private rooms = new Map<number, Room>();
  private nextId = 1;

  list(): Room[] {
    return [...this.rooms.values()].sort((a, b) => a.id - b.id);
  }

  get(id: number): Room | undefined {
    return this.rooms.get(id);
  }

  findByName(name: string): Room | undefined {
    const needle = name.trim().toLowerCase();
    return [...this.rooms.values()].find((r) => r.name.toLowerCase() === needle);
  }

  create(input: RoomInput): Room {
    const room: Room = { id: this.nextId++, ...input, equipment: [...input.equipment] };
    this.rooms.set(room.id, room);
    return room;
  }

  update(id: number, patch: Partial<RoomInput>): Room | undefined {
    const room = this.rooms.get(id);
    if (!room) return undefined;
    const updated: Room = { ...room, ...patch, id };
    this.rooms.set(id, updated);
    return updated;
  }

  delete(id: number): boolean {
    return this.rooms.delete(id);
  }
}

/**
 * Проверяет тело запроса для POST (partial=false) и PATCH (partial=true).
 *
 * TODO: сейчас тело принимается как есть — без проверки типов, диапазонов и лишних полей.
 * Правила (подробно — README.md):
 * - body должен быть объектом (не массив, не null) — иначе details [{ field: '(body)', … }];
 * - name: строка, после trim 1..100 символов; capacity: целое 1..1000;
 *   equipment: массив до 20 непустых строк (≤ 50 символов), по умолчанию [];
 * - при partial=false name и capacity обязательны;
 * - любое другое поле (включая id) — ошибка 'unknown field';
 * - все проблемы собрать и бросить ОДНУ ошибку:
 *   throw new HttpError(400, 'VALIDATION', 'Invalid room', [{ field, message }, …]);
 * - вернуть нормализованные данные (name обрезан по краям).
 */
export function validateRoomInput(body: unknown, partial: false): RoomInput;
export function validateRoomInput(body: unknown, partial: true): Partial<RoomInput>;
export function validateRoomInput(body: unknown, partial: boolean): Partial<RoomInput> {
  void partial;
  void HttpError;
  return body as Partial<RoomInput>;
}
