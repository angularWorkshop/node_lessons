import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { asc } from 'drizzle-orm';
import { DB, type Db } from '../db/db.ts';
import { rooms } from '../db/schema.ts';

/** Код ошибки Postgres «нарушена уникальность». Drizzle кладёт исходную ошибку в cause. */
const UNIQUE_VIOLATION = '23505';
const pgCode = (err: unknown) =>
  (err as { cause?: { code?: string } }).cause?.code ?? (err as { code?: string }).code;

@Injectable()
export class RoomsRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  findAll() {
    return this.db.select().from(rooms).orderBy(asc(rooms.id));
  }

  async create(data: { name: string; capacity: number }) {
    try {
      const [room] = await this.db.insert(rooms).values(data).returning();
      return room;
    } catch (err) {
      if (pgCode(err) === UNIQUE_VIOLATION) throw new ConflictException(`Комната «${data.name}» уже есть`);
      throw err;
    }
  }
}
