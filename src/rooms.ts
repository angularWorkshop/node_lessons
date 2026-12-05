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

interface Issue {
  field: string;
  message: string;
}

const FIELDS = ['name', 'capacity', 'equipment'] as const;

/**
 * Проверяет тело запроса для POST (partial=false) и PATCH (partial=true).
 * Собирает все проблемы и бросает одну HttpError 400 VALIDATION с details.
 * Возвращает нормализованные данные (name без пробелов по краям, equipment по умолчанию []).
 */
export function validateRoomInput(body: unknown, partial: false): RoomInput;
export function validateRoomInput(body: unknown, partial: true): Partial<RoomInput>;
export function validateRoomInput(body: unknown, partial: boolean): Partial<RoomInput> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new HttpError(400, 'VALIDATION', 'Body must be a JSON object', [{ field: '(body)', message: 'must be an object' }]);
  }
  const data = body as Record<string, unknown>;
  const issues: Issue[] = [];
  const result: Partial<RoomInput> = {};

  for (const key of Object.keys(data)) {
    if (!(FIELDS as readonly string[]).includes(key)) issues.push({ field: key, message: 'unknown field' });
  }

  if (data.name !== undefined) {
    if (typeof data.name !== 'string' || data.name.trim().length < 1 || data.name.trim().length > 100) {
      issues.push({ field: 'name', message: 'must be a string of 1..100 characters' });
    } else {
      result.name = data.name.trim();
    }
  } else if (!partial) {
    issues.push({ field: 'name', message: 'is required' });
  }

  if (data.capacity !== undefined) {
    if (typeof data.capacity !== 'number' || !Number.isInteger(data.capacity) || data.capacity < 1 || data.capacity > 1000) {
      issues.push({ field: 'capacity', message: 'must be an integer 1..1000' });
    } else {
      result.capacity = data.capacity;
    }
  } else if (!partial) {
    issues.push({ field: 'capacity', message: 'is required' });
  }

  if (data.equipment !== undefined) {
    const eq = data.equipment;
    if (!Array.isArray(eq) || eq.length > 20 || !eq.every((e) => typeof e === 'string' && e.trim().length >= 1 && e.length <= 50)) {
      issues.push({ field: 'equipment', message: 'must be an array of up to 20 non-empty strings' });
    } else {
      result.equipment = [...new Set(eq.map((e: string) => e.trim()))];
    }
  } else if (!partial) {
    result.equipment = [];
  }

  if (issues.length > 0) throw new HttpError(400, 'VALIDATION', 'Invalid room', issues);
  return result;
}
