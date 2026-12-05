import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createApp } from '../src/app.factory.ts';
import { AppModule } from '../src/app.module.ts';
import { BookingsService } from '../src/bookings/bookings.service.ts';
import { DB, type Db } from '../src/db/db.ts';
import { bookings, rooms } from '../src/db/schema.ts';

let app: NestFastifyApplication;
let db: Db;
beforeEach(async () => {
  app = await createApp(AppModule);
  db = app.get<Db>(DB);
  await db.insert(rooms).values([
    { name: 'Альфа', capacity: 6 },
    { name: 'Бета', capacity: 10 },
  ]);
});
afterEach(async () => {
  await app.close();
});

const slot = (from: string, to: string, extra: object = {}) => ({
  roomId: 1,
  title: 'Планёрка',
  startsAt: `2026-12-07T${from}:00.000Z`,
  endsAt: `2026-12-07T${to}:00.000Z`,
  ...extra,
});
const book = (payload: object) => app.inject({ method: 'POST', url: '/bookings', payload });

describe('создание брони', () => {
  it('свободное время → 201, бронь и участники сохранены', async () => {
    const res = await book(slot('09:00', '10:00', { attendees: ['a@example.com'] }));
    assert.equal(res.statusCode, 201);
    assert.equal(res.json().roomId, 1);
    assert.deepEqual(res.json().attendees, ['a@example.com']);
    const list = await app.inject({ method: 'GET', url: '/bookings', query: { roomId: '1' } });
    assert.equal(list.json().length, 1);
  });

  it('несуществующая комната → 404', async () => {
    assert.equal((await book(slot('09:00', '10:00', { roomId: 99 }))).statusCode, 404);
  });
});

describe('пересечения', () => {
  it('пересекающееся время в той же комнате → 409', async () => {
    await book(slot('09:00', '10:00'));
    assert.equal((await book(slot('09:30', '11:00'))).statusCode, 409);
    assert.equal((await book(slot('08:00', '12:00'))).statusCode, 409);
  });

  it('встык (10:00–11:00 после 09:00–10:00) → 201', async () => {
    await book(slot('09:00', '10:00'));
    assert.equal((await book(slot('10:00', '11:00'))).statusCode, 201);
  });

  it('то же время в другой комнате → 201', async () => {
    await book(slot('09:00', '10:00'));
    assert.equal((await book(slot('09:00', '10:00', { roomId: 2 }))).statusCode, 201);
  });
});

describe('транзакция', () => {
  it('ошибка при вставке участников откатывает и саму бронь', async () => {
    const service = app.get(BookingsService);
    const dto = {
      roomId: 1,
      title: 'Битая',
      startsAt: new Date('2026-12-07T09:00:00Z'),
      endsAt: new Date('2026-12-07T10:00:00Z'),
      attendees: ['ok@example.com', 'не-почта'], // нарушит CHECK в booking_attendees
    };
    await assert.rejects(service.create(dto));
    assert.equal((await db.select().from(bookings)).length, 0, 'брони не должно остаться');
  });

  it('5 параллельных броней на одно время → ровно одна 201, остальные 409', async () => {
    const results = await Promise.all(Array.from({ length: 5 }, () => book(slot('14:00', '15:00'))));
    const codes = results.map((r) => r.statusCode).sort();
    assert.deepEqual(codes, [201, 409, 409, 409, 409]);
    assert.equal((await db.select().from(bookings)).length, 1);
  });
});
