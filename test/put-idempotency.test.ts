import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import inject from 'light-my-request';
import { createApp, type App } from '../src/app.ts';
import { RoomStore } from '../src/rooms.ts';

const silent = { error: () => {} };
let app: App;

const request = (opts: Parameters<typeof inject>[1]) => inject((req, res) => void app(req, res), opts);
const list = async (qs: string) => {
  const res = await request({ url: `/rooms${qs}` });
  assert.equal(res.statusCode, 200, `GET /rooms${qs} → ${res.statusCode} ${res.body}`);
  return res.json() as { items: Array<{ id: number; name: string; capacity: number }>; total: number; limit: number; offset: number };
};
const names = (page: { items: Array<{ name: string }> }) => page.items.map((r) => r.name);

beforeEach(() => {
  const store = new RoomStore();
  store.create({ name: 'Альфа', capacity: 4, equipment: ['tv'] });
  store.create({ name: 'Бета', capacity: 8, equipment: ['projector', 'whiteboard'] });
  store.create({ name: 'Гамма', capacity: 12, equipment: ['projector'] });
  store.create({ name: 'Дельта', capacity: 8, equipment: ['whiteboard'] });
  store.create({ name: 'Альфа-2', capacity: 20, equipment: ['projector', 'whiteboard', 'tv'] });
  app = createApp({ store, logger: silent });
});

describe('PUT /rooms/:id', () => {
  it('заменяет комнату целиком: не переданное equipment становится []', async () => {
    const res = await request({ method: 'PUT', url: '/rooms/2', payload: { name: 'Бета', capacity: 10 } });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { id: 2, name: 'Бета', capacity: 10, equipment: [] });
  });

  it('требует все обязательные поля (в отличие от PATCH)', async () => {
    const res = await request({ method: 'PUT', url: '/rooms/2', payload: { capacity: 10 } });
    assert.equal(res.statusCode, 400);
  });

  it('идемпотентен: повтор даёт тот же результат и состояние', async () => {
    const body = { name: 'Бета-Про', capacity: 9, equipment: ['tv'] };
    const first = await request({ method: 'PUT', url: '/rooms/2', payload: body });
    const second = await request({ method: 'PUT', url: '/rooms/2', payload: body });
    assert.equal(second.statusCode, 200);
    assert.deepEqual(second.json(), first.json());
    assert.equal((await list('')).total, 5);
  });

  it('несуществующая комната — 404 (PUT не создаёт)', async () => {
    const res = await request({ method: 'PUT', url: '/rooms/99', payload: { name: 'Новая', capacity: 3 } });
    assert.equal(res.statusCode, 404);
  });

  it('чужое имя — 409', async () => {
    const res = await request({ method: 'PUT', url: '/rooms/2', payload: { name: 'гамма', capacity: 3 } });
    assert.equal(res.statusCode, 409);
  });
});

describe('POST /rooms с Idempotency-Key', () => {
  const create = (key: string | undefined, payload: object) =>
    request({ method: 'POST', url: '/rooms', payload, headers: key ? { 'idempotency-key': key } : {} });

  it('повтор с тем же ключом не создаёт вторую комнату и возвращает тот же ответ', async () => {
    const first = await create('req-123', { name: 'Эпсилон', capacity: 6 });
    const second = await create('req-123', { name: 'Эпсилон', capacity: 6 });
    assert.equal(first.statusCode, 201);
    assert.equal(second.statusCode, 201);
    assert.deepEqual(second.json(), first.json());
    assert.equal(second.headers['location'], first.headers['location']);
    assert.equal(second.headers['idempotency-replayed'], 'true');
    assert.equal(first.headers['idempotency-replayed'], undefined);
    assert.equal((await list('')).total, 6);
  });

  it('тот же ключ с другим телом — 422 IDEMPOTENCY_KEY_REUSED', async () => {
    await create('req-1', { name: 'Эпсилон', capacity: 6 });
    const res = await create('req-1', { name: 'Дзета', capacity: 6 });
    assert.equal(res.statusCode, 422);
    assert.equal(res.json().error.code, 'IDEMPOTENCY_KEY_REUSED');
  });

  it('разные ключи — разные комнаты', async () => {
    assert.equal((await create('a', { name: 'Эпсилон', capacity: 6 })).statusCode, 201);
    assert.equal((await create('b', { name: 'Дзета', capacity: 6 })).statusCode, 201);
    assert.equal((await list('')).total, 7);
  });

  it('без ключа повтор — обычный POST (здесь — конфликт имени)', async () => {
    await create(undefined, { name: 'Эпсилон', capacity: 6 });
    assert.equal((await create(undefined, { name: 'Эпсилон', capacity: 6 })).statusCode, 409);
  });

  it('неуспешный запрос не запоминается: после исправления тот же ключ работает', async () => {
    assert.equal((await create('fix-me', { name: '', capacity: 6 })).statusCode, 400);
    // тело другое, но прошлый запрос не сохранялся — значит, это не «переиспользование»
    assert.equal((await create('fix-me', { name: 'Эта', capacity: 6 })).statusCode, 201);
  });
});
