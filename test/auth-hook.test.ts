import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { signJwt } from '../src/auth/jwt.ts';
import { JWT_SECRET } from '../src/config.ts';
import { createDb, type Db } from '../src/db/db.ts';

let db: Db;
let app: FastifyInstance;
let token: string;
beforeEach(async () => {
  db = await createDb();
  app = buildApp(db);
  await app.inject({ method: 'POST', url: '/auth/register', payload: { email: 'anna@example.com', password: 'anna-pass' } });
  const res = await app.inject({ method: 'POST', url: '/auth/login', payload: { email: 'anna@example.com', password: 'anna-pass' } });
  token = res.json().accessToken;
});
afterEach(async () => {
  await app.close();
  await db.$client.close();
});

const me = (authorization?: string) =>
  app.inject({ method: 'GET', url: '/auth/me', headers: authorization ? { authorization } : {} });
const anna = { sub: 1, email: 'anna@example.com', role: 'user' };

function assert401(res: { statusCode: number; json(): any; headers: Record<string, unknown> }, message: string) {
  assert.equal(res.statusCode, 401);
  assert.deepEqual(res.json(), { error: { code: 'UNAUTHORIZED', message } });
  assert.equal(res.headers['www-authenticate'], 'Bearer');
}

describe('authenticate', () => {
  it('с действующим токеном GET /auth/me → 200 { id, email, role }', async () => {
    const res = await me(`Bearer ${token}`);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { id: 1, email: 'anna@example.com', role: 'user' });
  });

  it('без заголовка → 401 «Нужен токен» + WWW-Authenticate: Bearer', async () => {
    assert401(await me(), 'Нужен токен');
  });

  it('не Bearer-схема → 401 «Нужен токен»', async () => {
    assert401(await me(`Basic ${Buffer.from('anna:anna-pass').toString('base64')}`), 'Нужен токен');
    assert401(await me(token), 'Нужен токен');
  });

  it('мусор вместо токена → 401 «Токен недействителен»', async () => {
    assert401(await me('Bearer not.a.token'), 'Токен недействителен');
  });

  it('токен, подписанный чужим секретом → 401', async () => {
    const forged = signJwt({ ...anna, role: 'admin' }, 'guessed-secret', { expiresIn: 900 });
    assert401(await me(`Bearer ${forged}`), 'Токен недействителен');
  });

  it('истёкший токен (наш секрет, но exp в прошлом) → 401', async () => {
    const expired = signJwt(anna, JWT_SECRET, { expiresIn: 900, now: Date.now() - 3_600_000 });
    assert401(await me(`Bearer ${expired}`), 'Токен недействителен');
  });

  it('пишущие маршруты без токена → 401', async () => {
    const calls = [
      { method: 'POST', url: '/rooms', payload: { name: 'Альфа', capacity: 4 } },
      { method: 'DELETE', url: '/rooms/1' },
      { method: 'POST', url: '/bookings', payload: { roomId: 1, userId: 1, title: 'Планёрка', startsAt: '2030-01-01T10:00:00Z', endsAt: '2030-01-01T11:00:00Z' } },
      { method: 'DELETE', url: '/bookings/1' },
    ] as const;
    for (const call of calls) {
      assert.equal((await app.inject(call)).statusCode, 401, `${call.method} ${call.url}`);
    }
  });

  it('проверка токена раньше проверки тела: без токена и с кривым телом → 401, а не 400', async () => {
    const res = await app.inject({ method: 'POST', url: '/rooms', payload: { nope: true } });
    assert.equal(res.statusCode, 401);
  });

  it('чтение остаётся открытым: GET /health, /rooms, /bookings → 200', async () => {
    for (const url of ['/health', '/rooms', '/bookings']) {
      assert.equal((await app.inject({ method: 'GET', url })).statusCode, 200, url);
    }
  });

  it('с токеном пишущие маршруты работают', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/rooms',
      headers: { authorization: `Bearer ${token}` },
      payload: { name: 'Альфа', capacity: 4 },
    });
    assert.equal(res.statusCode, 201);
  });
});
