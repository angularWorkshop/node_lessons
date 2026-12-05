import { Injectable, type PipeTransform } from '@nestjs/common';
import type { Room } from './rooms.service.ts';

/**
 * TODO: id → комната.
 *  - внедри RoomsService через конструктор (пайп — тоже провайдер)
 *  - rooms.findOne(id); нет комнаты → NotFoundException(`Комната ${id} не найдена`)
 */
@Injectable()
export class RoomByIdPipe implements PipeTransform<number, Room> {
  transform(id: number): Room {
    return { id, name: 'TODO' };
  }
}
