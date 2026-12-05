import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../src/app.ts';
import { createDb } from '../src/db.ts';
import { backoffDelay, JobQueue, PermanentError, type JobLogger } from '../src/jobs.ts';
import type { Reminder } from '../src/reminders.ts';
import { rooms } from '../src/schema.ts';
import { FakeClock } from './fake-clock.ts';

const policy = { baseMs: 1000, maxMs: 60_000, jitter: false };

let clock: FakeClock;
let logs: Array<{ level: 'info' | 'warn' | 'error'; obj: Record<string, unknown>; msg: string }>;
let log: JobLogger;

beforeEach(() => {
  clock = new FakeClock();
  logs = [];
  const at = (level: 'info' | 'warn' | 'error') => (obj: Record<string, unknown>, msg: string) => void logs.push({ level, obj, msg });
  log = { info: at('info'), warn: at('warn'), error: at('error') } as unknown as JobLogger;
});

/** Очередь с обработчиком, который падает первые failures раз; times — моменты вызовов от старта. */
function flaky(failures: number, error: () => Error = () => new Error('smtp timeout')) {
  const start = clock.now();
  const times: number[] = [];
  const queue = new JobQueue(clock, log, { retry: { maxAttempts: 5, ...policy } });
  queue.register('send', async () => {
    times.push(clock.now() - start);
    if (times.length <= failures) throw error();
  });
  queue.schedule('send', { to: 'a@example.com' }, new Date(start), 'mail:1');
  return { queue, times };
}

describe('backoffDelay', () => {
  it('без jitter задержка удваивается: 1с, 2с, 4с, 8с', () => {
    assert.deepEqual(
      [1, 2, 3, 4].map((n) => backoffDelay(n, policy)),
      [1000, 2000, 4000, 8000],
    );
  });

  it('задержка не превышает maxMs', () => {
    assert.equal(backoffDelay(10, policy), 60_000);
    assert.equal(backoffDelay(30, policy), 60_000);
  });

  it('full jitter: случайная задержка от 0 до экспоненциальной', () => {
    const jittered = { ...policy, jitter: true };
    assert.equal(backoffDelay(3, jittered, () => 0.5), 2000);
    assert.equal(backoffDelay(3, jittered, () => 0), 0);
    assert.ok(backoffDelay(3, jittered, () => 0.9999) < 4000);
  });
});

describe('повторы в очереди', () => {
  it('две ошибки, потом успех: попытки в 0, +1с, +3с и больше ни одной', async () => {
    const { queue, times } = flaky(2);
    await clock.advance(60_000);
    assert.deepEqual(times, [0, 1000, 3000]);
    assert.equal(queue.size, 0);
    assert.deepEqual(queue.dead(), []);
  });

  it('ошибка каждый раз: 5 попыток, затем задача в dead с последней ошибкой', async () => {
    const { queue, times } = flaky(Infinity);
    await clock.advance(10 * 60_000);
    assert.deepEqual(times, [0, 1000, 3000, 7000, 15000]);
    const dead = queue.dead();
    assert.equal(dead.length, 1);
    assert.equal(dead[0].type, 'send');
    assert.equal(dead[0].attempts, 5);
    assert.equal(dead[0].lastError, 'smtp timeout');
    assert.equal(queue.size, 0);
  });

  it('PermanentError не повторяется: сразу в dead', async () => {
    const { queue, times } = flaky(Infinity, () => new PermanentError('no such mailbox'));
    await clock.advance(60_000);
    assert.deepEqual(times, [0]);
    assert.equal(queue.dead()[0].lastError, 'no such mailbox');
  });

  it('каждый повтор — warn с attempt и delayMs, окончательный провал — error', async () => {
    flaky(Infinity);
    await clock.advance(10 * 60_000);
    const warns = logs.filter((l) => l.level === 'warn');
    assert.deepEqual(
      warns.map((l) => [l.obj.attempt, l.obj.delayMs]),
      [
        [1, 1000],
        [2, 2000],
        [3, 4000],
        [4, 8000],
      ],
    );
    const errors = logs.filter((l) => l.level === 'error');
    assert.equal(errors.length, 1);
    assert.equal(errors[0].obj.attempt, 5);
  });

  it('отмена во время ожидания повтора — больше попыток нет', async () => {
    const { queue, times } = flaky(Infinity);
    await clock.advance(500);
    assert.equal(queue.cancelByKey('mail:1'), true);
    await clock.advance(60_000);
    assert.deepEqual(times, [0]);
    assert.deepEqual(queue.dead(), []);
  });
});

describe('напоминания о брони', () => {
  it('почта упала на первой попытке — напоминание приходит повтором', async () => {
    const db = await createDb();
    await db.insert(rooms).values({ name: 'Альфа', capacity: 4 });
    const sent: Reminder[] = [];
    let calls = 0;
    const app = buildApp(db, {
      clock,
      retry: { jitter: false },
      notify: (r) => {
        calls++;
        if (calls === 1) throw new Error('smtp down');
        sent.push(r);
      },
    });
    try {
      const res = await app.inject({
        method: 'POST',
        url: '/bookings',
        payload: { roomId: 1, title: 'Ретро', startsAt: '2030-01-01T10:00:00.000Z', endsAt: '2030-01-01T11:00:00.000Z' },
      });
      assert.equal(res.statusCode, 201);
      await clock.advance(45 * 60_000);
      assert.equal(sent.length, 0);
      await clock.advance(1000);
      assert.equal(sent.length, 1);
      assert.equal(sent[0].title, 'Ретро');
    } finally {
      await app.close();
      await db.$client.close();
    }
  });
});
