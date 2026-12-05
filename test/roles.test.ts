import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { createDb, type Db } from '../src/db/db.ts';
import { rooms, users } from '../src/db/schema.ts';

let db: Db;
let app: FastifyInstance;
const tokens: Record<string, string> = {};
beforeEach(async () => {
  db = await createDb();
  app = buildApp(db);
  for (const who of ['admin', 'anna']) {
    await app.inject({ method: 'POST', url: '/auth/register', payload: { email: `${who}@example.com`, password: `${who}-pass` } });
  }
  // Админа через API не создать (и правильно) — назначаем в базе.
  await db.update(users).set({ role: 'admin' }).where(eq(users.email, 'admin@example.com'));
  for (const who of ['admin', 'anna']) {
    const res = await app.inject({ method: 'POST', url: '/auth/login', payload: { email: `${who}@example.com`, password: `${who}-pass` } });
    tokens[who] = res.json().accessToken;
  }
});
afterEach(async () => {
  await app.close();
  await db.$client.close();
});

const call = (method: 'GET' | 'POST' | 'DELETE', url: string, who?: string, payload?: object) =>
  app.inject({ method, url, payload, headers: who ? { authorization: `Bearer ${tokens[who]}` } : {} });

describe('requireRole("admin") на комнатах', () => {
  it('POST /rooms пользователем → 403 FORBIDDEN «Недостаточно прав»', async () => {
    const res = await call('POST', '/rooms', 'anna', { name: 'Альфа', capacity: 4 });
    assert.equal(res.statusCode, 403);
    assert.deepEqual(res.json(), { error: { code: 'FORBIDDEN', message: 'Недостаточно прав' } });
    assert.equal((await db.select().from(rooms)).length, 0);
  });

  it('POST /rooms админом → 201', async () => {
    assert.equal((await call('POST', '/rooms', 'admin', { name: 'Альфа', capacity: 4 })).statusCode, 201);
  });

  it('без токена → 401, а не 403: сначала «кто ты», потом «что тебе можно»', async () => {
    assert.equal((await call('POST', '/rooms', undefined, { name: 'Альфа', capacity: 4 })).statusCode, 401);
    assert.equal((await call('DELETE', '/rooms/1')).statusCode, 401);
  });

  it('DELETE /rooms/:id: пользователю 403 (комната цела), админу 204', async () => {
    const { id } = (await call('POST', '/rooms', 'admin', { name: 'Альфа', capacity: 4 })).json();
    assert.equal((await call('DELETE', `/rooms/${id}`, 'anna')).statusCode, 403);
    assert.equal((await db.select().from(rooms)).length, 1);
    assert.equal((await call('DELETE', `/rooms/${id}`, 'admin')).statusCode, 204);
  });

  it('GET /rooms доступен всем', async () => {
    assert.equal((await call('GET', '/rooms')).statusCode, 200);
    assert.equal((await call('GET', '/rooms', 'anna')).statusCode, 200);
  });

  it('бронировать может и обычный пользователь', async () => {
    await call('POST', '/rooms', 'admin', { name: 'Альфа', capacity: 4 });
    const res = await call('POST', '/bookings', 'anna', {
      roomId: 1, userId: 2, title: 'Планёрка', startsAt: '2030-01-01T10:00:00Z', endsAt: '2030-01-01T11:00:00Z',
    });
    assert.equal(res.statusCode, 201);
  });
});
