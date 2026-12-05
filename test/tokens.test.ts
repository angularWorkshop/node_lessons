import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from '../src/app.module.ts';
import { CLOCK } from '../src/clock.ts';
import { InMemoryRoomsRepository, ROOMS_REPOSITORY, type NewRoom, type Room } from '../src/rooms/rooms.repository.ts';
import { createTestApp } from './helpers.ts';

let app: NestFastifyApplication;
afterEach(async () => {
  await app?.close();
});

const fixedClock = { now: () => new Date('2026-12-04T09:00:00.000Z') };

describe('провайдеры по умолчанию', () => {
  it('ROOMS_REPOSITORY → экземпляр InMemoryRoomsRepository (useClass)', async () => {
    app = await createTestApp(AppModule);
    assert.ok(app.get(ROOMS_REPOSITORY) instanceof InMemoryRoomsRepository);
  });

  it('CLOCK → объект с now(), возвращающим Date (useValue)', async () => {
    app = await createTestApp(AppModule);
    assert.ok(app.get(CLOCK).now() instanceof Date);
  });

  it('POST /rooms → 201, createdAt — текущее время в ISO', async () => {
    app = await createTestApp(AppModule);
    const before = Date.now();
    const res = await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Альфа', capacity: 6 } });
    assert.equal(res.statusCode, 201);
    const createdAt = Date.parse(res.json().createdAt);
    assert.ok(createdAt >= before - 1000 && createdAt <= Date.now() + 1000);
  });
});

describe('подмена провайдеров (overrideProvider)', () => {
  it('подменённые часы → createdAt из них', async () => {
    app = await createTestApp(AppModule, (b) => b.overrideProvider(CLOCK).useValue(fixedClock));
    const res = await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Альфа', capacity: 6 } });
    assert.equal(res.json().createdAt, '2026-12-04T09:00:00.000Z');
  });

  it('подменённый репозиторий: GET /rooms читает из него', async () => {
    const fake = { findAll: async () => [{ id: 7, name: 'Из фейка', capacity: 3, createdAt: 'x' }], create: async () => null };
    app = await createTestApp(AppModule, (b) => b.overrideProvider(ROOMS_REPOSITORY).useValue(fake));
    const res = await app.inject({ method: 'GET', url: '/rooms' });
    assert.deepEqual(res.json(), [{ id: 7, name: 'Из фейка', capacity: 3, createdAt: 'x' }]);
  });

  it('подменённый репозиторий: POST /rooms передаёт в него name, capacity, createdAt', async () => {
    const calls: NewRoom[] = [];
    const fake = {
      findAll: async () => [],
      create: async (data: NewRoom): Promise<Room> => {
        calls.push(data);
        return { id: 1, ...data };
      },
    };
    app = await createTestApp(AppModule, (b) =>
      b.overrideProvider(ROOMS_REPOSITORY).useValue(fake).overrideProvider(CLOCK).useValue(fixedClock),
    );
    await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Бета', capacity: 4 } });
    assert.deepEqual(calls, [{ name: 'Бета', capacity: 4, createdAt: '2026-12-04T09:00:00.000Z' }]);
  });
});
