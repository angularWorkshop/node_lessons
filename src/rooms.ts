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
 * Нормализация уже проверенного схемой тела: имя без пробелов по краям, оборудование без повторов.
 * Проверять типы и диапазоны здесь больше не нужно — это сделала JSON Schema до обработчика.
 */
export function normalizeRoomInput<T extends Partial<RoomInput>>(input: T): T {
  const result = { ...input };
  if (result.name !== undefined) result.name = result.name.trim();
  if (result.equipment !== undefined) result.equipment = [...new Set(result.equipment.map((e) => e.trim()))];
  return result;
}
