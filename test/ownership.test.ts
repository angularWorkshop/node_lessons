import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { createDb, type Db } from '../src/db/db.ts';
import { bookings, rooms, users } from '../src/db/schema.ts';

let db: Db;
let app: FastifyInstance;
const tokens: Record<string, string> = {};
beforeEach(async () => {
  db = await createDb();
  app = buildApp(db);
  for (const who of ['admin', 'anna', 'boris']) {
    await app.inject({ method: 'POST', url: '/auth/register', payload: { email: `${who}@example.com`, password: `${who}-pass` } });
  }
  await db.update(users).set({ role: 'admin' }).where(eq(users.email, 'admin@example.com'));
  for (const who of ['admin', 'anna', 'boris']) {
    const res = await app.inject({ method: 'POST', url: '/auth/login', payload: { email: `${who}@example.com`, password: `${who}-pass` } });
    tokens[who] = res.json().accessToken;
  }
  await db.insert(rooms).values({ name: 'Альфа', capacity: 4 });
});
afterEach(async () => {
  await app.close();
  await db.$client.close();
});

// id пользователей: admin — 1, anna — 2, boris — 3.
const call = (method: 'GET' | 'POST' | 'DELETE', url: string, who?: string, payload?: object) =>
  app.inject({ method, url, payload, headers: who ? { authorization: `Bearer ${tokens[who]}` } : {} });
let hour = 9;
const slot = () => {
  hour++;
  return { startsAt: `2030-01-01T${hour}:00:00Z`, endsAt: `2030-01-01T${hour}:30:00Z` };
};
const book = (who: string) => call('POST', '/bookings', who, { roomId: 1, title: 'Планёрка', ...slot() });

describe('владелец брони', () => {
  it('POST /bookings → 201, автор — из токена', async () => {
    const res = await book('anna');
    assert.equal(res.statusCode, 201);
    assert.equal(res.json().userId, 2);
  });

  it('userId в теле → 400: забронировать от чужого имени нельзя', async () => {
    const res = await call('POST', '/bookings', 'anna', { roomId: 1, userId: 3, title: 'Чужая', ...slot() });
    assert.equal(res.statusCode, 400);
    assert.equal((await db.select().from(bookings)).length, 0);
  });

  it('GET /bookings/mine — только свои брони', async () => {
    await book('anna');
    await book('anna');
    await book('boris');
    const mine = (await call('GET', '/bookings/mine', 'anna')).json();
    assert.equal(mine.length, 2);
    assert.ok(mine.every((b: { userId: number }) => b.userId === 2));
    assert.equal((await call('GET', '/bookings/mine')).statusCode, 401);
  });

  it('свою бронь автор отменяет → 204', async () => {
    const { id } = (await book('anna')).json();
    assert.equal((await call('DELETE', `/bookings/${id}`, 'anna')).statusCode, 204);
    assert.equal((await db.select().from(bookings)).length, 0);
  });

  it('чужую бронь — 403 FORBIDDEN, бронь на месте', async () => {
    const { id } = (await book('anna')).json();
    const res = await call('DELETE', `/bookings/${id}`, 'boris');
    assert.equal(res.statusCode, 403);
    assert.equal(res.json().error.code, 'FORBIDDEN');
    assert.equal((await db.select().from(bookings)).length, 1);
  });

  it('админ отменяет чужую бронь → 204', async () => {
    const { id } = (await book('anna')).json();
    assert.equal((await call('DELETE', `/bookings/${id}`, 'admin')).statusCode, 204);
  });

  it('несуществующая бронь → 404 (а не 403)', async () => {
    assert.equal((await call('DELETE', '/bookings/999', 'boris')).statusCode, 404);
  });
});
