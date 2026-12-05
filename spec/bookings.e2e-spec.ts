import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from '../src/app.module.ts';
import { createTestApp } from '../test/helpers.ts';

let app: NestFastifyApplication;
const tokens: Record<string, string> = {};

beforeEach(async () => {
  app = await createTestApp(AppModule);
  for (const who of ['admin', 'anna', 'boris']) {
    const res = await app.inject({ method: 'POST', url: '/auth/login', payload: { email: `${who}@example.com`, password: `${who}-pass` } });
    tokens[who] = res.json().accessToken;
  }
});
afterEach(async () => {
  await app.close();
});

const as = (who: string | undefined) => (who ? { authorization: `Bearer ${tokens[who]}` } : {});
const book = (who: string | undefined, payload: object = { roomId: 1, title: 'Планёрка' }) =>
  app.inject({ method: 'POST', url: '/bookings', headers: as(who), payload });

describe('POST /bookings', () => {
  it('с токеном → 201, userId из токена', async () => {
    const res = await book('anna');
    assert.equal(res.statusCode, 201);
    assert.equal(res.json().userId, 2);
  });

  it('без токена → 401', async () => {
    assert.equal((await book(undefined)).statusCode, 401);
  });

  it('пустой title или roomId строкой → 400', async () => {
    assert.equal((await book('anna', { roomId: 1, title: '' })).statusCode, 400);
    assert.equal((await book('anna', { roomId: 'abc', title: 'x' })).statusCode, 400);
  });
});

describe('GET /bookings/mine', () => {
  it('показывает только свои брони', async () => {
    await book('anna');
    const mine = await app.inject({ method: 'GET', url: '/bookings/mine', headers: as('anna') });
    const others = await app.inject({ method: 'GET', url: '/bookings/mine', headers: as('boris') });
    assert.equal(mine.json().length, 1);
    assert.deepEqual(others.json(), []);
  });
});

describe('DELETE /bookings/:id', () => {
  it('чужую → 403, бронь остаётся', async () => {
    const { id } = (await book('anna')).json();
    const res = await app.inject({ method: 'DELETE', url: `/bookings/${id}`, headers: as('boris') });
    assert.equal(res.statusCode, 403);
    const mine = await app.inject({ method: 'GET', url: '/bookings/mine', headers: as('anna') });
    assert.equal(mine.json().length, 1);
  });

  it('свою → 204', async () => {
    const { id } = (await book('anna')).json();
    assert.equal((await app.inject({ method: 'DELETE', url: `/bookings/${id}`, headers: as('anna') })).statusCode, 204);
  });

  it('админ — чужую → 204; несуществующую → 404', async () => {
    const { id } = (await book('anna')).json();
    assert.equal((await app.inject({ method: 'DELETE', url: `/bookings/${id}`, headers: as('admin') })).statusCode, 204);
    assert.equal((await app.inject({ method: 'DELETE', url: '/bookings/999', headers: as('admin') })).statusCode, 404);
  });
});
