import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Module } from '@nestjs/common';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createApp } from '../src/app.factory.ts';
import { AppModule } from '../src/app.module.ts';
import { DatabaseModule } from '../src/db/database.module.ts';
import { DB, type Db } from '../src/db/db.ts';
import { RoomsModule } from '../src/rooms/rooms.module.ts';

let app: NestFastifyApplication | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

const post = (payload: object) => app!.inject({ method: 'POST', url: '/rooms', payload });

describe('DatabaseModule.forRoot', () => {
  it('возвращает глобальный динамический модуль, который экспортирует DB', () => {
    const dyn = DatabaseModule.forRoot();
    assert.equal(dyn.module, DatabaseModule);
    assert.equal(dyn.global, true);
    assert.ok(dyn.exports?.includes(DB));
    assert.ok(dyn.providers?.some((p) => typeof p === 'object' && 'provide' in p && p.provide === DB));
  });

  it('RoomsModule не импортирует DatabaseModule, но получает DB — модуль глобальный', async () => {
    assert.equal((Reflect.getMetadata('imports', RoomsModule) ?? []).length, 0);
    app = await createApp(AppModule);
    const res = await app.inject({ method: 'GET', url: '/rooms' });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), []);
  });
});

describe('Drizzle-репозиторий', () => {
  it('POST /rooms → 201, комната в базе', async () => {
    app = await createApp(AppModule);
    const res = await post({ name: 'Альфа', capacity: 6 });
    assert.equal(res.statusCode, 201);
    assert.deepEqual(res.json(), { id: 1, name: 'Альфа', capacity: 6 });
  });

  it('повтор имени → 409 (UNIQUE из Postgres)', async () => {
    app = await createApp(AppModule);
    await post({ name: 'Альфа', capacity: 6 });
    assert.equal((await post({ name: 'Альфа', capacity: 2 })).statusCode, 409);
  });
});

describe('жизненный цикл', () => {
  it('app.close() закрывает PGlite (onApplicationShutdown)', async () => {
    const local = await createApp(AppModule);
    const db = local.get<Db>(DB);
    await local.close();
    assert.equal(db.$client.closed, true);
  });

  it('с dataDir данные переживают перезапуск приложения', async () => {
    const dataDir = await mkdtemp(join(tmpdir(), 'edutec-s8-'));
    @Module({ imports: [DatabaseModule.forRoot({ dataDir }), RoomsModule] })
    class DiskModule {}
    try {
      app = await createApp(DiskModule);
      await post({ name: 'На диске', capacity: 3 });
      await app.close();
      app = await createApp(DiskModule);
      const res = await app.inject({ method: 'GET', url: '/rooms' });
      assert.deepEqual(res.json().map((r: { name: string }) => r.name), ['На диске']);
      await app.close();
      app = undefined;
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });
});
