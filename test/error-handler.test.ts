import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Writable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { RoomStore } from '../src/rooms.ts';

let app: FastifyInstance | undefined;
afterEach(() => app?.close());

function capture() {
  const lines: Array<{ level: number; msg: string; err?: { message: string } }> = [];
  const stream = new Writable({
    write(chunk, _enc, done) {
      for (const line of String(chunk).split('\n')) if (line.trim()) lines.push(JSON.parse(line));
      done();
    },
  });
  return { lines, stream };
}

function seeded() {
  const store = new RoomStore();
  store.create({ name: 'Альфа', capacity: 4, equipment: [] });
  return store;
}

const json = { 'content-type': 'application/json' };

describe('ошибки Fastify → наши коды', () => {
  it('чужой Content-Type — 415 UNSUPPORTED_MEDIA_TYPE', async () => {
    app = buildApp();
    const res = await app.inject({
      method: 'POST',
      url: '/rooms',
      payload: 'name=Альфа',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
    });
    assert.equal(res.statusCode, 415);
    assert.equal(res.json().error.code, 'UNSUPPORTED_MEDIA_TYPE');
  });

  it('тело больше 1 МБ — 413 PAYLOAD_TOO_LARGE', async () => {
    app = buildApp();
    const payload = JSON.stringify({ name: 'x'.repeat(1_100_000), capacity: 1 });
    const res = await app.inject({ method: 'POST', url: '/rooms', payload, headers: json });
    assert.equal(res.statusCode, 413);
    assert.equal(res.json().error.code, 'PAYLOAD_TOO_LARGE');
  });

  it('битый JSON и пустое тело — 400 INVALID_JSON', async () => {
    const a = buildApp();
    app = a;
    for (const payload of ['{"name":', '']) {
      const res = await a.inject({ method: 'POST', url: '/rooms', payload, headers: json });
      assert.equal(res.statusCode, 400, JSON.stringify(payload));
      assert.equal(res.json().error.code, 'INVALID_JSON', JSON.stringify(payload));
    }
  });

  it('битый percent-encoding в URL — 400 BAD_REQUEST в нашем формате, а не в формате Fastify', async () => {
    app = buildApp();
    const res = await app.inject({ method: 'GET', url: '/rooms/%E0%A4%A' });
    assert.equal(res.statusCode, 400);
    assert.deepEqual(Object.keys(res.json()), ['error']);
    assert.equal(res.json().error.code, 'BAD_REQUEST');
  });
});

describe('единый формат', () => {
  it('любая ошибка — только { error: { code, message, details? } }, без statusCode и FST_ERR_*', async () => {
    const a = buildApp({ store: seeded() });
    app = a;
    const cases = [
      { method: 'GET', url: '/nope' },
      { method: 'DELETE', url: '/rooms' },
      { method: 'GET', url: '/rooms/99' },
      { method: 'GET', url: '/rooms/abc' },
      { method: 'GET', url: '/rooms/%E0%A4%A' },
      { method: 'POST', url: '/rooms', payload: '{', headers: json },
      { method: 'POST', url: '/rooms', payload: { name: 'альфа', capacity: 2 } },
    ] as const;
    for (const c of cases) {
      const res = await a.inject(c);
      const body = res.json();
      assert.deepEqual(Object.keys(body), ['error'], `${c.method} ${c.url}`);
      assert.equal(typeof body.error.code, 'string');
      assert.equal(typeof body.error.message, 'string');
      assert.ok(!body.error.code.startsWith('FST_'), `${c.method} ${c.url}: ${body.error.code}`);
      assert.ok(Object.keys(body.error).every((k) => ['code', 'message', 'details'].includes(k)));
    }
  });

  it('ошибка валидации — по-прежнему 400 VALIDATION с details', async () => {
    app = buildApp();
    const res = await app.inject({ method: 'POST', url: '/rooms', payload: { capacity: 0 } });
    assert.equal(res.json().error.code, 'VALIDATION');
    assert.equal(res.json().error.details.length, 2);
  });
});

describe('500 и логи', () => {
  it('неожиданная ошибка — ровно { error: INTERNAL }, причина — только в логе error', async () => {
    const { lines, stream } = capture();
    class BrokenStore extends RoomStore {
      override list(): never {
        throw new Error('connection refused 10.0.0.5:5432');
      }
    }
    app = buildApp({ store: new BrokenStore(), logger: { level: 'info', stream } });
    const res = await app.inject({ method: 'GET', url: '/rooms' });
    assert.equal(res.statusCode, 500);
    assert.deepEqual(res.json(), { error: { code: 'INTERNAL', message: 'Internal Server Error' } });
    assert.ok(!res.body.includes('10.0.0.5'));
    assert.equal(lines.find((l) => l.level === 50)?.err?.message, 'connection refused 10.0.0.5:5432');
  });

  it('ожидаемые ошибки (400, 404, 409, 415) в лог уровня error не попадают', async () => {
    const { lines, stream } = capture();
    const a = buildApp({ store: seeded(), logger: { level: 'info', stream } });
    app = a;
    await a.inject({ method: 'GET', url: '/rooms/99' });
    await a.inject({ method: 'POST', url: '/rooms', payload: { name: 'альфа', capacity: 2 } });
    await a.inject({ method: 'POST', url: '/rooms', payload: '{', headers: json });
    await a.inject({ method: 'POST', url: '/rooms', payload: 'x', headers: { 'content-type': 'text/plain' } });
    assert.deepEqual(
      lines.filter((l) => l.level >= 50),
      [],
    );
  });
});
