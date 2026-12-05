import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { IncomingMessage } from 'node:http';
import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { genReqId } from '../src/request-id.ts';
import { RoomStore } from '../src/rooms.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

let app: FastifyInstance | undefined;
afterEach(() => app?.close());

describe('genReqId', () => {
  it('без заголовка — UUID, каждый раз новый', () => {
    const req = { headers: {} } as IncomingMessage;
    const a = genReqId(req);
    const b = genReqId(req);
    assert.match(a, UUID);
    assert.notEqual(a, b);
  });

  it('корректный входящий X-Request-Id используется как есть', () => {
    const id = genReqId({ headers: { 'x-request-id': 'edge-42.a_B' } } as unknown as IncomingMessage);
    assert.equal(id, 'edge-42.a_B');
  });

  it('некорректный входящий (пробел, кириллица, пустой, длиннее 64) заменяется на UUID', () => {
    for (const bad of ['has space', 'запрос-1', '', 'x'.repeat(65), 'a\nb']) {
      const id = genReqId({ headers: { 'x-request-id': bad } } as unknown as IncomingMessage);
      assert.match(id, UUID, JSON.stringify(bad));
    }
  });
});

describe('X-Request-Id в ответах', () => {
  it('ответ без входящего заголовка — свой UUID, у двух запросов разный', async () => {
    app = buildApp();
    const a = await app.inject({ method: 'GET', url: '/rooms' });
    const b = await app.inject({ method: 'GET', url: '/rooms' });
    assert.match(String(a.headers['x-request-id']), UUID);
    assert.notEqual(a.headers['x-request-id'], b.headers['x-request-id']);
  });

  it('входящий корректный id возвращается обратно', async () => {
    app = buildApp();
    const res = await app.inject({ method: 'GET', url: '/rooms', headers: { 'x-request-id': 'trace-123' } });
    assert.equal(res.headers['x-request-id'], 'trace-123');
  });

  it('заголовок есть и в ответах с ошибкой: 404, 405, 400, 500', async (t) => {
    t.mock.method(console, 'error', () => {});
    class BrokenStore extends RoomStore {
      override list(): never {
        throw new Error('boom');
      }
    }
    const broken = buildApp({ store: new BrokenStore() });
    app = broken;
    for (const [method, url, status] of [
      ['GET', '/nope', 404],
      ['DELETE', '/rooms', 405],
      ['GET', '/rooms/abc', 400],
      ['GET', '/rooms', 500],
    ] as const) {
      const res = await broken.inject({ method, url, headers: { 'x-request-id': `id-${status}` } });
      assert.equal(res.statusCode, status, `${method} ${url}`);
      assert.equal(res.headers['x-request-id'], `id-${status}`, `${method} ${url}`);
    }
  });

  it('тот же id — в логах запроса (reqId)', async () => {
    const lines: Array<{ reqId?: string; msg: string }> = [];
    const stream = new Writable({
      write(chunk, _enc, done) {
        for (const line of String(chunk).split('\n')) if (line.trim()) lines.push(JSON.parse(line));
        done();
      },
    });
    app = buildApp({ logger: { level: 'info', stream } });
    await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Альфа', capacity: 4 }, headers: { 'x-request-id': 'trace-777' } });
    const created = lines.find((l) => l.msg === 'room created');
    assert.equal(created?.reqId, 'trace-777');
  });
});
