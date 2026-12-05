import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { RoomStore } from '../src/rooms.ts';

interface LogLine {
  level: number;
  msg: string;
  reqId?: string;
  [key: string]: unknown;
}

/** Поток, который складывает JSON-строки pino в массив — так тест «читает» логи. */
function capture() {
  const lines: LogLine[] = [];
  const stream = new Writable({
    write(chunk, _enc, done) {
      for (const line of String(chunk).split('\n')) if (line.trim()) lines.push(JSON.parse(line));
      done();
    },
  });
  return { lines, stream };
}

let app: FastifyInstance | undefined;
afterEach(() => app?.close());

describe('логгер приложения', () => {
  it('buildApp({ logger }) включает pino: на запрос — строки incoming request / request completed', async () => {
    const { lines, stream } = capture();
    app = buildApp({ logger: { level: 'info', stream } });
    await app.inject({ method: 'GET', url: '/rooms' });
    const msgs = lines.map((l) => l.msg);
    assert.ok(msgs.includes('incoming request'), `строки лога: ${JSON.stringify(msgs)}`);
    assert.ok(msgs.includes('request completed'));
  });

  it('создание комнаты пишет info "room created" с roomId и reqId запроса', async () => {
    const { lines, stream } = capture();
    app = buildApp({ logger: { level: 'info', stream } });
    await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Альфа', capacity: 4 } });
    const created = lines.find((l) => l.msg === 'room created');
    assert.ok(created, 'нет строки "room created"');
    assert.equal(created.level, 30);
    assert.equal(created.roomId, 1);
    const incoming = lines.find((l) => l.msg === 'incoming request');
    assert.ok(created.reqId && created.reqId === incoming?.reqId, 'строка должна идти через request.log (тот же reqId)');
  });

  it('удаление комнаты пишет info "room deleted" с roomId', async () => {
    const { lines, stream } = capture();
    const store = new RoomStore();
    store.create({ name: 'Альфа', capacity: 4, equipment: [] });
    app = buildApp({ store, logger: { level: 'info', stream } });
    assert.equal((await app.inject({ method: 'DELETE', url: '/rooms/1' })).statusCode, 204);
    const deleted = lines.find((l) => l.msg === 'room deleted');
    assert.ok(deleted, 'нет строки "room deleted"');
    assert.equal(deleted.roomId, 1);
    assert.ok(deleted.reqId);
  });

  it('уровень warn отсекает info: ни одной строки ниже 40', async () => {
    const { lines, stream } = capture();
    app = buildApp({ logger: { level: 'warn', stream } });
    await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Альфа', capacity: 4 } });
    assert.deepEqual(
      lines.filter((l) => l.level < 40),
      [],
    );
  });

  it('неожиданная ошибка — error-строка с err и reqId, клиенту — 500 без подробностей, console.error не вызывается', async (t) => {
    const consoleError = t.mock.method(console, 'error', () => {});
    const { lines, stream } = capture();
    class BrokenStore extends RoomStore {
      override list(): never {
        throw new Error('disk on fire');
      }
    }
    app = buildApp({ store: new BrokenStore(), logger: { level: 'info', stream } });
    const res = await app.inject({ method: 'GET', url: '/rooms' });
    assert.equal(res.statusCode, 500);
    assert.deepEqual(res.json(), { error: { code: 'INTERNAL', message: 'Internal Server Error' } });
    const errorLine = lines.find((l) => l.level === 50);
    assert.ok(errorLine, 'нет строки уровня error');
    assert.equal((errorLine.err as { message: string }).message, 'disk on fire');
    assert.ok(errorLine.reqId);
    assert.equal(consoleError.mock.callCount(), 0);
  });
});
