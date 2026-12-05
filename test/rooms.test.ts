import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createApp } from '../src/app.factory.ts';
import { AppModule } from '../src/app.module.ts';
import { RoomsService } from '../src/rooms/rooms.service.ts';

// Комнаты живут в памяти сервиса — на каждый тест свежее приложение.
let app: NestFastifyApplication;
beforeEach(async () => {
  app = await createApp(AppModule);
});
afterEach(async () => {
  await app.close();
});

const post = (payload: object) => app.inject({ method: 'POST', url: '/rooms', payload });

describe('rooms: чтение и создание', () => {
  it('GET /rooms на пустом приложении → 200 []', async () => {
    const res = await app.inject({ method: 'GET', url: '/rooms' });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), []);
  });

  it('POST /rooms → 201 и комната с id', async () => {
    const res = await post({ name: 'Альфа', capacity: 6 });
    assert.equal(res.statusCode, 201);
    assert.deepEqual(res.json(), { id: 1, name: 'Альфа', capacity: 6 });
  });

  it('GET /rooms возвращает созданные комнаты по порядку id', async () => {
    await post({ name: 'Альфа', capacity: 6 });
    await post({ name: 'Бета', capacity: 10 });
    const res = await app.inject({ method: 'GET', url: '/rooms' });
    assert.deepEqual(res.json().map((r: { name: string }) => r.name), ['Альфа', 'Бета']);
  });

  it('GET /rooms/1 → комната', async () => {
    await post({ name: 'Альфа', capacity: 6 });
    const res = await app.inject({ method: 'GET', url: '/rooms/1' });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { id: 1, name: 'Альфа', capacity: 6 });
  });
});

describe('rooms: ошибки', () => {
  it('GET /rooms/99 → 404 «Комната 99 не найдена»', async () => {
    const res = await app.inject({ method: 'GET', url: '/rooms/99' });
    assert.equal(res.statusCode, 404);
    assert.equal(res.json().message, 'Комната 99 не найдена');
  });

  it('GET /rooms/abc → 400: id должен быть числом (ParseIntPipe)', async () => {
    const res = await app.inject({ method: 'GET', url: '/rooms/abc' });
    assert.equal(res.statusCode, 400);
  });
});

describe('rooms: удаление', () => {
  it('DELETE /rooms/1 → 204 без тела, потом GET → 404', async () => {
    await post({ name: 'Альфа', capacity: 6 });
    const del = await app.inject({ method: 'DELETE', url: '/rooms/1' });
    assert.equal(del.statusCode, 204);
    assert.equal(del.body, '');
    const res = await app.inject({ method: 'GET', url: '/rooms/1' });
    assert.equal(res.statusCode, 404);
  });

  it('DELETE /rooms/99 → 404', async () => {
    const res = await app.inject({ method: 'DELETE', url: '/rooms/99' });
    assert.equal(res.statusCode, 404);
  });
});

describe('провайдер', () => {
  it('контроллер и app.get(RoomsService) — один и тот же экземпляр (синглтон)', async () => {
    app.get(RoomsService).create({ name: 'Из сервиса', capacity: 2 });
    const res = await app.inject({ method: 'GET', url: '/rooms' });
    assert.deepEqual(res.json(), [{ id: 1, name: 'Из сервиса', capacity: 2 }]);
  });
});
