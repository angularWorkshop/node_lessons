import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import inject from 'light-my-request';
import { createApp, type App } from '../src/app.ts';
import { RoomStore } from '../src/rooms.ts';

const silent = { error: () => {} };
let app: App;

// Свежее приложение с пустым хранилищем на каждый тест: тесты не зависят друг от друга.
beforeEach(() => {
  app = createApp({ logger: silent });
});

const request = (opts: Parameters<typeof inject>[1]) => inject((req, res) => void app(req, res), opts);
const post = (payload: unknown) => request({ method: 'POST', url: '/rooms', payload: payload as object });
const patch = (id: number | string, payload: unknown) => request({ method: 'PATCH', url: `/rooms/${id}`, payload: payload as object });

describe('GET /rooms', () => {
  it('пустой список — []', async () => {
    const res = await request({ url: '/rooms' });
    assert.equal(res.statusCode, 200);
    assert.equal(res.headers['content-type'], 'application/json; charset=utf-8');
    assert.deepEqual(res.json(), []);
  });

  it('возвращает созданные комнаты по возрастанию id', async () => {
    await post({ name: 'Альфа', capacity: 4 });
    await post({ name: 'Бета', capacity: 8 });
    const res = await request({ url: '/rooms' });
    assert.deepEqual(
      res.json().map((r: { id: number; name: string }) => [r.id, r.name]),
      [
        [1, 'Альфа'],
        [2, 'Бета'],
      ],
    );
  });
});

describe('POST /rooms', () => {
  it('создаёт комнату: 201, Location и тело', async () => {
    const res = await post({ name: 'Альфа', capacity: 4, equipment: ['tv'] });
    assert.equal(res.statusCode, 201);
    assert.equal(res.headers['location'], '/rooms/1');
    assert.deepEqual(res.json(), { id: 1, name: 'Альфа', capacity: 4, equipment: ['tv'] });
  });

  it('equipment по умолчанию — [], name обрезается по краям', async () => {
    const res = await post({ name: '  Бета  ', capacity: 8 });
    assert.deepEqual(res.json(), { id: 1, name: 'Бета', capacity: 8, equipment: [] });
  });

  it('невалидный JSON — 400 INVALID_JSON', async () => {
    const res = await request({
      method: 'POST',
      url: '/rooms',
      payload: '{"name": "A", capacity: 4',
      headers: { 'content-type': 'application/json' },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.code, 'INVALID_JSON');
  });

  it('пустое тело — 400 INVALID_JSON', async () => {
    const res = await request({ method: 'POST', url: '/rooms', headers: { 'content-type': 'application/json' } });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.code, 'INVALID_JSON');
  });

  it('не тот Content-Type — 415', async () => {
    const res = await request({
      method: 'POST',
      url: '/rooms',
      payload: 'name=A&capacity=4',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
    });
    assert.equal(res.statusCode, 415);
    assert.equal(res.json().error.code, 'UNSUPPORTED_MEDIA_TYPE');
  });

  it('Content-Type с charset допустим', async () => {
    const res = await request({
      method: 'POST',
      url: '/rooms',
      payload: JSON.stringify({ name: 'A', capacity: 4 }),
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
    assert.equal(res.statusCode, 201);
  });

  it('тело больше 1 МБ — 413', async () => {
    const res = await post({ name: 'A', capacity: 4, note: 'x'.repeat(1024 * 1024) });
    assert.equal(res.statusCode, 413);
    assert.equal(res.json().error.code, 'PAYLOAD_TOO_LARGE');
  });

  it('имя занято (без учёта регистра) — 409 CONFLICT', async () => {
    await post({ name: 'Альфа', capacity: 4 });
    const res = await post({ name: 'альфа', capacity: 6 });
    assert.equal(res.statusCode, 409);
    assert.equal(res.json().error.code, 'CONFLICT');
  });
});

