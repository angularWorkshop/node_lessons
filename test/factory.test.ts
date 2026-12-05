import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from '../src/app.module.ts';
import { APP_CONFIG } from '../src/config.ts';
import { DB, type Db } from '../src/db/db.ts';
import { PgRoomsRepository, ROOMS_REPOSITORY } from '../src/rooms/pg-rooms.repository.ts';
import { createTestApp } from './helpers.ts';

let app: NestFastifyApplication;
afterEach(async () => {
  // Закрывать БД при остановке приложения научимся в теме 6 (OnApplicationShutdown), пока — руками.
  const db = (() => {
    try {
      return app?.get<Db>(DB);
    } catch {
      return undefined;
    }
  })();
  await app?.close();
  await db?.close();
});

const names = async () => (await app.inject({ method: 'GET', url: '/rooms' })).json().map((r: { name: string }) => r.name);

describe('фабричный провайдер DB', () => {
  it('DB — готовый экземпляр PGlite (Nest дождался async-фабрики)', async () => {
    app = await createTestApp(AppModule);
    const db = app.get<Db>(DB);
    assert.ok(db instanceof PGlite);
    const { rows } = await db.query<{ ok: number }>('SELECT 1 AS ok');
    assert.equal(rows[0].ok, 1);
  });

  it('при старте в БД есть комнаты из конфига по умолчанию', async () => {
    app = await createTestApp(AppModule);
    assert.deepEqual(await names(), ['Альфа', 'Бета', 'Гамма']);
  });

  it('фабрика берёт комнаты из APP_CONFIG (inject) — подменённый конфиг', async () => {
    app = await createTestApp(AppModule, (b) =>
      b.overrideProvider(APP_CONFIG).useValue({ seedRooms: [{ name: 'Тестовая', capacity: 2 }] }),
    );
    assert.deepEqual(await names(), ['Тестовая']);
  });
});

describe('репозиторий поверх DB', () => {
  it('ROOMS_REPOSITORY — PgRoomsRepository (useClass)', async () => {
    app = await createTestApp(AppModule);
    assert.ok(app.get(ROOMS_REPOSITORY) instanceof PgRoomsRepository);
  });

  it('POST /rooms сохраняет комнату в PGlite', async () => {
    app = await createTestApp(AppModule, (b) => b.overrideProvider(APP_CONFIG).useValue({ seedRooms: [] }));
    const res = await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Дельта', capacity: 5 } });
    assert.equal(res.statusCode, 201);
    const { rows } = await app.get<Db>(DB).query<{ name: string }>('SELECT name FROM rooms');
    assert.deepEqual(rows, [{ name: 'Дельта' }]);
  });

  it('соединение одно: строка, вставленная через app.get(DB), видна в GET /rooms', async () => {
    app = await createTestApp(AppModule, (b) => b.overrideProvider(APP_CONFIG).useValue({ seedRooms: [] }));
    await app.get<Db>(DB).query("INSERT INTO rooms (name, capacity) VALUES ('Напрямую', 3)");
    assert.deepEqual(await names(), ['Напрямую']);
  });
});
