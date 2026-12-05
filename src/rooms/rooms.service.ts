import { Injectable, NotFoundException } from '@nestjs/common';

export interface Room {
  id: number;
  name: string;
  capacity: number;
}

export interface NewRoom {
  name: string;
  capacity: number;
}

@Injectable()
export class RoomsService {
  private readonly rooms = new Map<number, Room>();
  private nextId = 1;

  findAll(): Room[] {
    return [...this.rooms.values()].sort((a, b) => a.id - b.id);
  }

  findOne(id: number): Room {
    const room = this.rooms.get(id);
    if (!room) throw new NotFoundException(`Комната ${id} не найдена`);
    return room;
  }

  create(data: NewRoom): Room {
    const room = { id: this.nextId++, name: data.name, capacity: data.capacity };
    this.rooms.set(room.id, room);
    return room;
  }

  remove(id: number): void {
    this.findOne(id);
    this.rooms.delete(id);
  }
}
