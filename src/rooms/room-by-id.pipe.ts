import { Injectable, NotFoundException, type PipeTransform } from '@nestjs/common';
import { RoomsService, type Room } from './rooms.service.ts';

/** id (уже число после ParseIntPipe) → комната. Пайп — провайдер, ему можно внедрять сервисы. */
@Injectable()
export class RoomByIdPipe implements PipeTransform<number, Room> {
  constructor(private readonly rooms: RoomsService) {}

  transform(id: number): Room {
    const room = this.rooms.findOne(id);
    if (!room) throw new NotFoundException(`Комната ${id} не найдена`);
    return room;
  }
}
