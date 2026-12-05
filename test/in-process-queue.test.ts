import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { createDb, type Db } from '../src/db.ts';
import { JobQueue, type JobLogger } from '../src/jobs.ts';
import type { Reminder } from '../src/reminders.ts';
import { rooms } from '../src/schema.ts';
import { FakeClock } from './fake-clock.ts';

// Часы стоят на 2030-01-01 09:00 UTC и двигаются только через clock.advance().
const MIN = 60_000;
let db: Db;
let app: FastifyInstance;
let clock: FakeClock;
let sent: Reminder[];

beforeEach(async () => {
  db = await createDb();
  await db.insert(rooms).values([
    { name: 'Альфа', capacity: 4 },
    { name: 'Бета', capacity: 8 },
  ]);
  clock = new FakeClock();
  sent = [];
  app = buildApp(db, { clock, notify: (r) => void sent.push(r) });
});

afterEach(async () => {
  await app.close();
  await db.$client.close();
});

const book = async (roomId: number, startsAt: string, endsAt: string) => {
  const res = await app.inject({ method: 'POST', url: '/bookings', payload: { roomId, title: 'Демо', startsAt, endsAt } });
  assert.equal(res.statusCode, 201, res.body);
  return res.json() as { id: number };
};

const silentLog = (errors: unknown[] = []): JobLogger =>
  ({ info: () => {}, warn: () => {}, error: (obj: unknown) => void errors.push(obj) }) as unknown as JobLogger;

describe('напоминания о брони', () => {
  it('POST /bookings отвечает 201 сразу, напоминание пока не отправлено', async () => {
    await book(1, '2030-01-01T10:00:00.000Z', '2030-01-01T11:00:00.000Z');
    assert.deepEqual(sent, []);
    assert.equal(clock.pending, 1, 'должна быть одна запланированная задача');
  });

  it('напоминание приходит ровно за 15 минут до начала, не раньше', async () => {
    const { id } = await book(2, '2030-01-01T10:00:00.000Z', '2030-01-01T11:00:00.000Z');
    await clock.advance(45 * MIN - 1);
    assert.deepEqual(sent, []);
    await clock.advance(1);
    assert.deepEqual(sent, [{ bookingId: id, roomId: 2, title: 'Демо', startsAt: '2030-01-01T10:00:00.000Z' }]);
  });

  it('бронь через 5 минут — напоминание сразу, без ожидания', async () => {
    await book(1, '2030-01-01T09:05:00.000Z', '2030-01-01T09:30:00.000Z');
    await clock.advance(0);
    assert.equal(sent.length, 1);
  });

  it('отмена брони отменяет напоминание', async () => {
    const { id } = await book(1, '2030-01-01T10:00:00.000Z', '2030-01-01T11:00:00.000Z');
    const res = await app.inject({ method: 'DELETE', url: `/bookings/${id}` });
    assert.equal(res.statusCode, 204);
    assert.equal(clock.pending, 0);
    await clock.advance(120 * MIN);
    assert.deepEqual(sent, []);
  });

  it('напоминания приходят в порядке времени, а не создания', async () => {
    const late = await book(1, '2030-01-01T12:00:00.000Z', '2030-01-01T13:00:00.000Z');
    const early = await book(2, '2030-01-01T10:00:00.000Z', '2030-01-01T11:00:00.000Z');
    await clock.advance(4 * 60 * MIN);
    assert.deepEqual(
      sent.map((r) => r.bookingId),
      [early.id, late.id],
    );
  });

  it('app.close() останавливает очередь: таймеров не остаётся', async () => {
    await book(1, '2030-01-01T10:00:00.000Z', '2030-01-01T11:00:00.000Z');
    await app.close();
    assert.equal(clock.pending, 0);
  });
});

describe('JobQueue', () => {
  it('ошибка задачи логируется и не мешает следующим', async () => {
    const errors: unknown[] = [];
    const queue = new JobQueue(clock, silentLog(errors));
    const done: string[] = [];
    queue.register('work', async (payload) => {
      if (payload === 'bad') throw new Error('smtp down');
      done.push(payload as string);
    });
    queue.schedule('work', 'bad', new Date(clock.now() + 1000));
    queue.schedule('work', 'good', new Date(clock.now() + 2000));
    await clock.advance(2000);
    assert.deepEqual(done, ['good']);
    assert.equal(errors.length, 1);
    assert.equal((errors[0] as { err: Error }).err.message, 'smtp down');
    assert.equal(queue.size, 0);
  });

  it('неизвестный тип задачи — ошибка сразу при постановке', () => {
    const queue = new JobQueue(clock, silentLog());
    assert.throws(() => queue.schedule('nope', {}, new Date(clock.now())), /Unknown job type/);
  });
});
