import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createApp } from '../src/app.factory.ts';
import { AppModule } from '../src/app.module.ts';
import { RoomsService } from '../src/rooms/rooms.service.ts';

let app: NestFastifyApplication;
beforeEach(async () => {
  app = await createApp(AppModule);
  const rooms = app.get(RoomsService);
  rooms.create({ name: 'Гамма', capacity: 12 });
  rooms.create({ name: 'Альфа', capacity: 4 });
  rooms.create({ name: 'Дельта', capacity: 8 });
  rooms.create({ name: 'Бета', capacity: 6 });
});
afterEach(async () => {
  await app.close();
});

const list = (query: Record<string, string>) => app.inject({ method: 'GET', url: '/rooms', query });
const names = (res: { json(): { name: string }[] }) => res.json().map((r) => r.name);

describe('GET /rooms: query DTO', () => {
  it('без параметров → все комнаты', async () => {
    const res = await list({});
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().length, 4);
  });

  it('minCapacity=8 → только вместимые (строка из query стала числом)', async () => {
    assert.deepEqual(names(await list({ minCapacity: '8' })), ['Гамма', 'Дельта']);
  });

  it('minCapacity=abc → 400', async () => {
    assert.equal((await list({ minCapacity: 'abc' })).statusCode, 400);
  });

  it('sort=capacity сортирует, sort=price → 400', async () => {
    assert.deepEqual(names(await list({ sort: 'capacity' })), ['Альфа', 'Бета', 'Дельта', 'Гамма']);
    assert.equal((await list({ sort: 'price' })).statusCode, 400);
  });

  it('limit=2&offset=1 → вторая и третья комнаты; limit=51 → 400', async () => {
    assert.deepEqual(names(await list({ limit: '2', offset: '1' })), ['Альфа', 'Дельта']);
    assert.equal((await list({ limit: '51' })).statusCode, 400);
  });

  it('limit по умолчанию — 10', async () => {
    for (let i = 0; i < 10; i++) app.get(RoomsService).create({ name: `Комната ${i}`, capacity: 2 });
    assert.equal((await list({})).json().length, 10);
  });
});

describe('PATCH /rooms/:id: PartialType', () => {
  it('частичное обновление → 200, остальные поля не тронуты', async () => {
    const res = await app.inject({ method: 'PATCH', url: '/rooms/1', payload: { capacity: 20 } });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { id: 1, name: 'Гамма', capacity: 20 });
  });

  it('правила CreateRoomDto действуют и здесь: capacity 0, name числом, лишнее поле → 400', async () => {
    for (const payload of [{ capacity: 0 }, { name: 5 }, { owner: 'me' }]) {
      const res = await app.inject({ method: 'PATCH', url: '/rooms/1', payload });
      assert.equal(res.statusCode, 400, JSON.stringify(payload));
    }
  });
});
