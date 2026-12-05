import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createApp } from '../src/app.factory.ts';
import { AppModule } from '../src/app.module.ts';

let app: NestFastifyApplication;
const tokens: Record<string, string> = {};
beforeEach(async () => {
  app = await createApp(AppModule);
  for (const who of ['admin', 'anna', 'boris']) {
    const res = await app.inject({ method: 'POST', url: '/auth/login', payload: { email: `${who}@example.com`, password: `${who}-pass` } });
    tokens[who] = res.json().accessToken;
  }
});
afterEach(async () => {
  await app.close();
});

const call = (method: 'GET' | 'POST' | 'DELETE', url: string, who?: string, payload?: object) =>
  app.inject({ method, url, payload, headers: who ? { authorization: `Bearer ${tokens[who]}` } : {} });

describe('@Public()', () => {
  it('GET /health без токена → 200', async () => {
    assert.equal((await call('GET', '/health')).statusCode, 200);
  });

  it('POST /auth/login без токена → 200 и токен', async () => {
    assert.ok(tokens.anna, 'логин должен быть открытым');
  });
});

describe('глобальный AuthGuard (APP_GUARD)', () => {
  it('GET /bookings/mine без токена → 401, хотя на контроллере нет @UseGuards', async () => {
    assert.equal((await call('GET', '/bookings/mine')).statusCode, 401);
  });

  it('GET /auth/me с токеном → текущий пользователь через @CurrentUser()', async () => {
    const res = await call('GET', '/auth/me', 'boris');
    assert.deepEqual(res.json(), { id: 3, email: 'boris@example.com', role: 'user' });
  });
});

describe('брони и владелец', () => {
  it('POST /bookings → 201, userId — из токена', async () => {
    const res = await call('POST', '/bookings', 'anna', { roomId: 1, title: 'Планёрка' });
    assert.equal(res.statusCode, 201);
    assert.equal(res.json().userId, 2);
  });

  it('GET /bookings/mine — только свои брони', async () => {
    await call('POST', '/bookings', 'anna', { roomId: 1, title: 'Планёрка' });
    assert.equal((await call('GET', '/bookings/mine', 'anna')).json().length, 1);
    assert.equal((await call('GET', '/bookings/mine', 'boris')).json().length, 0);
  });

  it('чужую бронь отменить нельзя (403), свою — можно (204)', async () => {
    const { id } = (await call('POST', '/bookings', 'anna', { roomId: 1, title: 'Планёрка' })).json();
    assert.equal((await call('DELETE', `/bookings/${id}`, 'boris')).statusCode, 403);
    assert.equal((await call('DELETE', `/bookings/${id}`, 'anna')).statusCode, 204);
  });

  it('админ отменяет чужую бронь → 204', async () => {
    const { id } = (await call('POST', '/bookings', 'anna', { roomId: 1, title: 'Планёрка' })).json();
    assert.equal((await call('DELETE', `/bookings/${id}`, 'admin')).statusCode, 204);
  });
});
