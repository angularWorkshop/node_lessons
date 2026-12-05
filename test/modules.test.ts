import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createApp } from '../src/app.factory.ts';
import { AppModule } from '../src/app.module.ts';
import { RoomsModule } from '../src/rooms/rooms.module.ts';
import { RoomsService } from '../src/rooms/rooms.service.ts';
import { StatsModule } from '../src/stats/stats.module.ts';

const meta = (key: string, target: object): unknown[] => Reflect.getMetadata(key, target) ?? [];

describe('HTTP', () => {
  let app: NestFastifyApplication;
  beforeEach(async () => {
    app = await createApp(AppModule);
  });
  afterEach(async () => {
    await app.close();
  });

  it('GET /rooms работает из RoomsModule', async () => {
    const created = await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Альфа', capacity: 6 } });
    assert.equal(created.statusCode, 201);
    const res = await app.inject({ method: 'GET', url: '/rooms' });
    assert.equal(res.json().length, 1);
  });

  it('GET /stats без комнат → { rooms: 0, totalCapacity: 0, largest: null }', async () => {
    const res = await app.inject({ method: 'GET', url: '/stats' });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { rooms: 0, totalCapacity: 0, largest: null });
  });

  it('GET /stats видит комнаты, созданные через /rooms (один экземпляр RoomsService)', async () => {
    await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Альфа', capacity: 6 } });
    await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Бета', capacity: 10 } });
    const res = await app.inject({ method: 'GET', url: '/stats' });
    assert.deepEqual(res.json(), { rooms: 2, totalCapacity: 16, largest: 'Бета' });
  });
});

describe('устройство модулей', () => {
  it('RoomsModule объявляет контроллер, сервис и экспортирует RoomsService', () => {
    assert.ok(meta('providers', RoomsModule).includes(RoomsService), 'RoomsService в providers');
    assert.ok(meta('exports', RoomsModule).includes(RoomsService), 'RoomsService в exports');
    assert.equal(meta('controllers', RoomsModule).length, 1);
  });

  it('StatsModule импортирует RoomsModule, а не объявляет RoomsService заново', () => {
    assert.ok(meta('imports', StatsModule).includes(RoomsModule), 'RoomsModule в imports');
    assert.ok(!meta('providers', StatsModule).includes(RoomsService), 'RoomsService не должен быть в providers');
  });

  it('AppModule только собирает фичи: imports без своих controllers/providers', () => {
    const imports = meta('imports', AppModule);
    assert.ok(imports.includes(RoomsModule) && imports.includes(StatsModule));
    assert.equal(meta('controllers', AppModule).length, 0);
    assert.equal(meta('providers', AppModule).length, 0);
  });
});
