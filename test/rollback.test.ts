import { describe, it, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { createDb, type Db } from '../src/db.ts';
import { createRepos } from '../src/repos.ts';

let db: Db;
let app: FastifyInstance;
before(async () => {
  db = await createDb();
  app = buildApp(createRepos(db));
});
beforeEach(async () => {
  await db.exec(`
    TRUNCATE booking_attendees, bookings, rooms, users RESTART IDENTITY CASCADE;
    INSERT INTO users (email, role) VALUES ('admin@example.com', 'admin'), ('anna@example.com', 'user'), ('boris@example.com', 'user');
    INSERT INTO rooms (name, capacity) VALUES ('Альфа', 6);
  `);
});
after(async () => {
  await app.close();
  await db.close();
});

const slot = (from: string, to: string, attendees?: string[]) => ({
  roomId: 1,
  userId: 2,
  title: 'Планёрка',
  startsAt: `2026-12-07T${from}:00.000Z`,
  endsAt: `2026-12-07T${to}:00.000Z`,
  ...(attendees ? { attendees } : {}),
});
const book = (payload: object) => app.inject({ method: 'POST', url: '/bookings', payload });
const count = async (table: string) =>
  (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table}`)).rows[0]!.n;

// Первый адрес правильный, второй нарушит CHECK (email LIKE '%_@_%') в booking_attendees.
const BROKEN = ['anna@example.com', 'не-почта'];

describe('бронь с участниками', () => {
  it('201: участники в ответе и в booking_attendees', async () => {
    const res = await book(slot('09:00', '10:00', ['anna@example.com', 'boris@example.com']));
    assert.equal(res.statusCode, 201);
    assert.deepEqual(res.json().attendees, ['anna@example.com', 'boris@example.com']);
    assert.equal(await count('booking_attendees'), 2);
  });

  it('без участников — attendees: []', async () => {
    const res = await book(slot('09:00', '10:00'));
    assert.equal(res.statusCode, 201);
    assert.deepEqual(res.json().attendees, []);
  });

  it('битый email → 400 VALIDATION с полем attendees', async () => {
    const res = await book(slot('09:00', '10:00', BROKEN));
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.code, 'VALIDATION');
    assert.equal(res.json().error.details[0].field, 'attendees');
  });
});

describe('откат: всё или ничего', () => {
  it('после ошибки во втором участнике в базе нет ни брони, ни первого участника', async () => {
    await book(slot('09:00', '10:00', BROKEN));
    assert.equal(await count('bookings'), 0, 'бронь должна откатиться');
    assert.equal(await count('booking_attendees'), 0, 'первый участник должен откатиться');
  });

  it('время после неудачной попытки свободно: та же бронь с правильными адресами → 201', async () => {
    await book(slot('09:00', '10:00', BROKEN));
    const res = await book(slot('09:00', '10:00', ['anna@example.com', 'boris@example.com']));
    assert.equal(res.statusCode, 201, `ожидался 201, а пришёл ${res.statusCode} ${res.body}`);
  });

  it('последовательность id не откатывается: после неудачи следующая бронь получает id 2', async () => {
    await book(slot('09:00', '10:00', BROKEN));
    const res = await book(slot('11:00', '12:00'));
    assert.equal(res.statusCode, 201);
    assert.equal(res.json().id, 2, 'nextval() не участвует в транзакции — дырки в id это нормально');
  });
});
