import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { createDb, type Db } from '../src/db.ts';
import { rooms } from '../src/schema.ts';

interface LogLine {
  level: number;
  msg?: string;
  requestId?: string;
  [key: string]: unknown;
}

// Логи перехватываем через stream в опциях логгера: pino пишет туда строки JSON.
let lines: LogLine[];
let db: Db;
let app: FastifyInstance;

beforeEach(async () => {
  lines = [];
  db = await createDb();
  await db.insert(rooms).values([
    { name: 'Альфа', capacity: 4 },
    { name: 'Бета', capacity: 8 },
  ]);
  app = buildApp(db, {
    logger: { level: 'info', stream: { write: (chunk: string) => void lines.push(JSON.parse(chunk)) } },
  });
});

afterEach(async () => {
  await app.close();
  await db.$client.close();
});

const booking = (roomId: number, hour: number) => ({
  roomId,
  title: 'Планёрка',
  startsAt: `2030-01-01T${hour}:00:00.000Z`,
  endsAt: `2030-01-01T${hour}:30:00.000Z`,
});
const linesOf = (requestId: string) => lines.filter((l) => l.requestId === requestId);
const find = (msg: string) => lines.filter((l) => l.msg === msg);

describe('X-Request-Id', () => {
  it('входящий X-Request-Id подхватывается и возвращается в ответе', async () => {
    const res = await app.inject({ url: '/rooms', headers: { 'x-request-id': 'req-123' } });
    assert.equal(res.headers['x-request-id'], 'req-123');
  });

  it('без заголовка или с мусором в нём генерируется UUID', async () => {
    const uuid = /^[0-9a-f-]{36}$/;
    const a = await app.inject({ url: '/rooms' });
    const b = await app.inject({ url: '/rooms', headers: { 'x-request-id': 'bad id with spaces' } });
    assert.match(String(a.headers['x-request-id']), uuid);
    assert.match(String(b.headers['x-request-id']), uuid);
    assert.notEqual(a.headers['x-request-id'], b.headers['x-request-id']);
  });
});

describe('логи запроса', () => {
  it('все строки лога запроса содержат поле requestId', async () => {
    await app.inject({ method: 'POST', url: '/bookings', payload: booking(1, 10), headers: { 'x-request-id': 'req-1' } });
    assert.ok(lines.length >= 2, `ожидали хотя бы 2 строки лога, есть ${lines.length}`);
    for (const line of lines) assert.equal(line.requestId, 'req-1', JSON.stringify(line));
  });

  it('ровно одна строка «request completed» на запрос: method, url, statusCode, responseTime', async () => {
    await app.inject({ url: '/rooms?limit=1', headers: { 'x-request-id': 'req-2' } });
    const own = linesOf('req-2');
    assert.equal(own.length, 1, JSON.stringify(own));
    const [line] = own;
    assert.equal(line.msg, 'request completed');
    assert.equal(line.level, 30);
    assert.equal(line.method, 'GET');
    assert.equal(line.url, '/rooms?limit=1');
    assert.equal(line.statusCode, 200);
    assert.equal(typeof line.responseTime, 'number');
    assert.equal(find('incoming request').length, 0, 'стандартные строки Fastify отключены');
  });

  it('«booking created» пишется дочерним логгером запроса: requestId, roomId, bookingId', async () => {
    const res = await app.inject({ method: 'POST', url: '/bookings', payload: booking(2, 10), headers: { 'x-request-id': 'req-3' } });
    assert.equal(res.statusCode, 201);
    const [line] = find('booking created');
    assert.ok(line, 'нет строки «booking created»');
    assert.equal(line.requestId, 'req-3');
    assert.equal(line.roomId, 2);
    assert.equal(line.bookingId, res.json().id);
  });

  it('параллельные запросы не смешиваются: у каждой брони свой requestId', async () => {
    await Promise.all([
      app.inject({ method: 'POST', url: '/bookings', payload: booking(1, 11), headers: { 'x-request-id': 'req-a' } }),
      app.inject({ method: 'POST', url: '/bookings', payload: booking(2, 11), headers: { 'x-request-id': 'req-b' } }),
    ]);
    const created = find('booking created');
    assert.equal(created.length, 2);
    const byRequest = Object.fromEntries(created.map((l) => [l.requestId, l.roomId]));
    assert.deepEqual(byRequest, { 'req-a': 1, 'req-b': 2 });
  });

  it('отказ из-за пересечения тоже логируется с requestId и roomId', async () => {
    await app.inject({ method: 'POST', url: '/bookings', payload: booking(1, 12) });
    const res = await app.inject({ method: 'POST', url: '/bookings', payload: booking(1, 12), headers: { 'x-request-id': 'req-4' } });
    assert.equal(res.statusCode, 409);
    const line = linesOf('req-4').find((l) => l.msg !== 'request completed');
    assert.ok(line, 'нет доменной строки об отказе');
    assert.equal(line.roomId, 1);
  });

  it('500: строка уровня error с requestId и стеком, клиенту — без подробностей', async () => {
    app.get('/boom', async () => {
      throw new Error('connection pool exhausted');
    });
    const res = await app.inject({ url: '/boom', headers: { 'x-request-id': 'req-5' } });
    assert.equal(res.statusCode, 500);
    assert.equal(res.json().error.message, 'Internal Server Error');
    const errors = linesOf('req-5').filter((l) => l.level >= 50);
    const withErr = errors.find((l) => (l.err as { message?: string } | undefined)?.message === 'connection pool exhausted');
    assert.ok(withErr, JSON.stringify(linesOf('req-5')));
    assert.match(String((withErr.err as { stack?: string }).stack), /connection pool exhausted/);
  });

  it('ошибки клиента (4xx) не пишутся уровнем error', async () => {
    await app.inject({ method: 'POST', url: '/rooms', payload: { name: '' }, headers: { 'x-request-id': 'req-6' } });
    await app.inject({ url: '/rooms/999', headers: { 'x-request-id': 'req-6' } });
    const own = linesOf('req-6');
    assert.equal(own.length, 2, JSON.stringify(own));
    assert.ok(own.every((l) => l.level < 50), JSON.stringify(own));
  });
});
