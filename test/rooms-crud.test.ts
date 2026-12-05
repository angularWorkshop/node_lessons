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

describe('GET /rooms/:id', () => {
  it('возвращает комнату', async () => {
    await post({ name: 'Альфа', capacity: 4 });
    const res = await request({ url: '/rooms/1' });
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().name, 'Альфа');
  });

  it('нет такой — 404 NOT_FOUND', async () => {
    const res = await request({ url: '/rooms/99' });
    assert.equal(res.statusCode, 404);
    assert.equal(res.json().error.code, 'NOT_FOUND');
  });

  it('id не положительное целое — 400', async () => {
    for (const id of ['abc', '0', '-1', '1.5', '01']) {
      const res = await request({ url: `/rooms/${id}` });
      assert.equal(res.statusCode, 400, `id=${id}`);
      assert.equal(res.json().error.code, 'VALIDATION');
    }
  });
});

describe('PATCH /rooms/:id', () => {
  it('меняет только переданные поля', async () => {
    await post({ name: 'Альфа', capacity: 4, equipment: ['tv'] });
    const res = await patch(1, { capacity: 6 });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { id: 1, name: 'Альфа', capacity: 6, equipment: ['tv'] });
    assert.equal((await request({ url: '/rooms/1' })).json().capacity, 6);
  });

  it('проверяет переданные поля', async () => {
    await post({ name: 'Альфа', capacity: 4 });
    const res = await patch(1, { capacity: -5 });
    assert.equal(res.statusCode, 400);
    assert.equal((await request({ url: '/rooms/1' })).json().capacity, 4, 'неверный PATCH не должен ничего менять');
  });

  it('нельзя менять id', async () => {
    await post({ name: 'Альфа', capacity: 4 });
    const res = await patch(1, { id: 5 });
    assert.equal(res.statusCode, 400);
  });

  it('переименование в чужое имя — 409, в своё же — 200', async () => {
    await post({ name: 'Альфа', capacity: 4 });
    await post({ name: 'Бета', capacity: 8 });
    assert.equal((await patch(2, { name: 'АЛЬФА' })).statusCode, 409);
    assert.equal((await patch(2, { name: 'бета' })).statusCode, 200);
  });

  it('нет такой — 404', async () => {
    const res = await patch(42, { capacity: 6 });
    assert.equal(res.statusCode, 404);
  });
});

describe('DELETE /rooms/:id', () => {
  it('удаляет: 204 без тела, повторно — 404', async () => {
    await post({ name: 'Альфа', capacity: 4 });
    const res = await request({ method: 'DELETE', url: '/rooms/1' });
    assert.equal(res.statusCode, 204);
    assert.equal(res.body, '');
    assert.equal((await request({ url: '/rooms/1' })).statusCode, 404);
    assert.equal((await request({ method: 'DELETE', url: '/rooms/1' })).statusCode, 404);
  });

  it('id после удаления не переиспользуется', async () => {
    await post({ name: 'Альфа', capacity: 4 });
    await request({ method: 'DELETE', url: '/rooms/1' });
    const res = await post({ name: 'Бета', capacity: 8 });
    assert.equal(res.json().id, 2);
  });
});

describe('ошибки', () => {
  it('неизвестный маршрут — 404, неверный метод — 405', async () => {
    assert.equal((await request({ url: '/users' })).statusCode, 404);
    assert.equal((await request({ method: 'PUT', url: '/rooms' })).statusCode, 405);
  });

  it('неожиданная ошибка — 500 без подробностей', async () => {
    const broken = new RoomStore();
    broken.list = () => {
      throw new Error('disk on fire at /var/lib/rooms');
    };
    app = createApp({ store: broken, logger: silent });
    const res = await request({ url: '/rooms' });
    assert.equal(res.statusCode, 500);
    assert.deepEqual(res.json(), { error: { code: 'INTERNAL', message: 'Internal Server Error' } });
  });
});
