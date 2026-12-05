import { Injectable } from '@nestjs/common';
import type { CreateRoomDto } from './create-room.dto.ts';

export interface Room extends CreateRoomDto {
  id: number;
}

@Injectable()
export class RoomsService {
  private readonly rooms: Room[] = [];

  findAll(): Room[] {
    return this.rooms;
  }

  create(dto: CreateRoomDto): Room {
    const room = { id: this.rooms.length + 1, ...dto };
    this.rooms.push(room);
    return room;
  }
}
