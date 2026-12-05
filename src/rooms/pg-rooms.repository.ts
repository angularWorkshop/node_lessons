import { Inject, Injectable } from '@nestjs/common';
import { DB, type Db } from '../db/db.ts';

export interface Room {
  id: number;
  name: string;
  capacity: number;
}

export const ROOMS_REPOSITORY = Symbol('ROOMS_REPOSITORY');

/** Репозиторий из S5: сырой SQL с параметрами. */
@Injectable()
export class PgRoomsRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  async findAll(): Promise<Room[]> {
    const { rows } = await this.db.query<Room>('SELECT id, name, capacity FROM rooms ORDER BY id');
    return rows;
  }

  async create(data: { name: string; capacity: number }): Promise<Room> {
    const { rows } = await this.db.query<Room>(
      'INSERT INTO rooms (name, capacity) VALUES ($1, $2) RETURNING id, name, capacity',
      [data.name, data.capacity],
    );
    return rows[0];
  }
}
