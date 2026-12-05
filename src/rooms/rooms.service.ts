import { Injectable } from '@nestjs/common';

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

  /** Все комнаты по возрастанию id. */
  findAll(): Room[] {
    // TODO
    return [];
  }

  /** Комната по id. Нет такой — NotFoundException(`Комната ${id} не найдена`) → Nest ответит 404. */
  findOne(id: number): Room {
    // TODO
    throw new Error(`TODO: findOne(${id})`);
  }

  /** Новая комната с id = 1, 2, 3… */
  create(data: NewRoom): Room {
    // TODO
    throw new Error(`TODO: create(${data.name})`);
  }

  /** Удалить комнату. Нет такой — тот же NotFoundException. */
  remove(id: number): void {
    // TODO
    throw new Error(`TODO: remove(${id})`);
  }
}
