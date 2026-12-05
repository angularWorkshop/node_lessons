import { Injectable, NotFoundException } from '@nestjs/common';
import type { CreateRoomDto } from './create-room.dto.ts';
import type { ListRoomsQuery } from './list-rooms.query.ts';
import type { UpdateRoomDto } from './update-room.dto.ts';

export interface Room extends CreateRoomDto {
  id: number;
}

@Injectable()
export class RoomsService {
  private readonly rooms: Room[] = [];

  findAll(query: ListRoomsQuery): Room[] {
    let result = this.rooms.filter((r) => query.minCapacity === undefined || r.capacity >= query.minCapacity);
    if (query.sort === 'name') result = [...result].sort((a, b) => a.name.localeCompare(b.name));
    if (query.sort === 'capacity') result = [...result].sort((a, b) => a.capacity - b.capacity);
    // Если limit/offset пришли строками, slice('1', '3') сработает «случайно», а 1 + '2' даст '12'.
    return result.slice(query.offset, query.offset + query.limit);
  }

  create(dto: CreateRoomDto): Room {
    const room = { id: this.rooms.length + 1, ...dto };
    this.rooms.push(room);
    return room;
  }

  update(id: number, dto: UpdateRoomDto): Room {
    const room = this.rooms.find((r) => r.id === id);
    if (!room) throw new NotFoundException(`Комната ${id} не найдена`);
    Object.assign(room, dto);
    return room;
  }
}
