import { Injectable } from '@nestjs/common';

export interface Room {
  id: number;
  name: string;
  capacity: number;
  createdAt: string;
}

export type NewRoom = Omit<Room, 'id'>;

/** Контракт хранилища — как репозиторий из S5. Реализаций может быть несколько. */
export interface RoomsRepository {
  findAll(): Promise<Room[]>;
  create(data: NewRoom): Promise<Room>;
}

/** Интерфейса в рантайме нет, поэтому провайдер ищется по токену. */
export const ROOMS_REPOSITORY = Symbol('ROOMS_REPOSITORY');

@Injectable()
export class InMemoryRoomsRepository implements RoomsRepository {
  private readonly rooms: Room[] = [];

  async findAll(): Promise<Room[]> {
    return [...this.rooms];
  }

  async create(data: NewRoom): Promise<Room> {
    const room = { id: this.rooms.length + 1, ...data };
    this.rooms.push(room);
    return room;
  }
}
