import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { createDb, type Db } from '../src/db.ts';
import { createShutdown } from '../src/lifecycle.ts';
import { rooms } from '../src/schema.ts';
import { FakeTimers } from './fake-timers.ts';

let db: Db;
let app: FastifyInstance;
let timers: FakeTimers;
let exits: number[];
/** Отпускает «зависший» onClose в конце теста, чтобы afterEach мог закрыть приложение. */
let release: () => void;

beforeEach(async () => {
  db = await createDb();
  await db.insert(rooms).values({ name: 'Альфа', capacity: 4 });
  app = buildApp(db);
  timers = new FakeTimers();
  exits = [];
  release = () => {};
});

afterEach(async () => {
  release();
  await app.close();
  if (!db.$client.closed) await db.$client.close();
});

const tick = () => new Promise<void>((resolve) => setImmediate(resolve));
const shutdownFor = (timeoutMs = 10_000) => createShutdown({ app, timeoutMs, timers, exit: (code) => void exits.push(code) });
/** onClose, который не завершается, пока тест не вызовет release(). */
const hangOnClose = () => {
  let done!: () => void;
  const gate = new Promise<void>((resolve) => (done = resolve));
  app.addHook('onClose', () => gate);
  release = done;
};

describe('app.close()', () => {
  it('закрывает PGlite в onClose', async () => {
    await app.ready();
    assert.equal(db.$client.closed, false);
    await app.close();
    assert.equal(db.$client.closed, true);
  });

  it('запрос в работе дожидается ответа, а база закрывается только после него', async () => {
    let entered!: () => void;
    const inHandler = new Promise<void>((resolve) => (entered = resolve));
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => (finish = resolve));
    app.get('/slow', async () => {
      entered();
      await gate;
      return db.select().from(rooms);
    });

    const response = app.inject({ url: '/slow' });
    await inHandler;
    const closing = app.close();
    for (let i = 0; i < 5; i++) await tick();
    assert.equal(db.$client.closed, false, 'база закрыта под запросом, который ещё выполняется');

    finish();
    const res = await response;
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), [{ id: 1, name: 'Альфа', capacity: 4 }]);
    await closing;
    assert.equal(db.$client.closed, true);
  });
});

describe('createShutdown', () => {
  it('сигнал → app.close() → exit(0), таймер снят', async () => {
    await shutdownFor()('SIGTERM');
    assert.deepEqual(exits, [0]);
    assert.equal(db.$client.closed, true);
    assert.equal(timers.pending, 0, 'таймер таймаута не снят');
  });

  it('close завис — exit(1) ровно по таймауту', async () => {
    hangOnClose();
    void shutdownFor(5000)('SIGTERM');
    await tick();
    timers.advance(4999);
    assert.deepEqual(exits, []);
    timers.advance(1);
    assert.deepEqual(exits, [1]);
  });

  it('повторный сигнал во время остановки — exit(1) сразу', async () => {
    hangOnClose();
    const shutdown = shutdownFor();
    void shutdown('SIGTERM');
    await tick();
    await shutdown('SIGINT');
    assert.deepEqual(exits, [1]);
  });

  it('exit вызывается один раз: close завершился уже после таймаута', async () => {
    hangOnClose();
    const done = shutdownFor(1000)('SIGTERM');
    await tick();
    timers.advance(1000);
    release();
    await done;
    assert.deepEqual(exits, [1]);
  });

  it('ошибка при закрытии — exit(1)', async () => {
    app.addHook('onClose', async () => {
      throw new Error('flush failed');
    });
    await shutdownFor()('SIGTERM');
    assert.deepEqual(exits, [1]);
    assert.equal(timers.pending, 0);
  });
});
