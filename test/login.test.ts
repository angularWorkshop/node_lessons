import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { createDb, type Db } from '../src/db/db.ts';
import { refreshTokens, users } from '../src/db/schema.ts';

let db: Db;
let app: FastifyInstance;
beforeEach(async () => {
  db = await createDb();
  app = buildApp(db);
  await app.inject({ method: 'POST', url: '/auth/register', payload: { email: 'anna@example.com', password: 'anna-pass' } });
});
afterEach(async () => {
  await app.close();
  await db.$client.close();
});

const login = (email: string, password: string) =>
  app.inject({ method: 'POST', url: '/auth/login', payload: { email, password } });
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

describe('POST /auth/login', () => {
  it('200 и ровно { accessToken, refreshToken }', async () => {
    const res = await login('anna@example.com', 'anna-pass');
    assert.equal(res.statusCode, 200);
    assert.deepEqual(Object.keys(res.json()).sort(), ['accessToken', 'refreshToken']);
  });

  it('accessToken подписан нашим секретом: sub, email, role', async () => {
    const { accessToken } = (await login('anna@example.com', 'anna-pass')).json();
    const payload = app.jwt.verify<{ sub: number; email: string; role: string }>(accessToken);
    assert.equal(payload.sub, 1);
    assert.equal(payload.email, 'anna@example.com');
    assert.equal(payload.role, 'user');
  });

  it('accessToken живёт 15 минут (exp − iat = 900)', async () => {
    const { accessToken } = (await login('anna@example.com', 'anna-pass')).json();
    const { iat, exp } = app.jwt.decode<{ iat: number; exp: number }>(accessToken)!;
    assert.equal(exp - iat, 900);
  });

  it('роль в токене берётся из базы', async () => {
    await db.update(users).set({ role: 'admin' }).where(eq(users.email, 'anna@example.com'));
    const { accessToken } = (await login('anna@example.com', 'anna-pass')).json();
    assert.equal(app.jwt.decode<{ role: string }>(accessToken)!.role, 'admin');
  });

  it('email в любом регистре', async () => {
    assert.equal((await login('ANNA@Example.com', 'anna-pass')).statusCode, 200);
  });

  it('неверный пароль → 401 UNAUTHORIZED «Неверный email или пароль»', async () => {
    const res = await login('anna@example.com', 'wrong-pass');
    assert.equal(res.statusCode, 401);
    assert.deepEqual(res.json(), { error: { code: 'UNAUTHORIZED', message: 'Неверный email или пароль' } });
  });

  it('неизвестный email → тот же самый ответ, без подсказки', async () => {
    const wrongPassword = await login('anna@example.com', 'wrong-pass');
    const unknown = await login('nobody@example.com', 'anna-pass');
    assert.equal(unknown.statusCode, 401);
    assert.equal(unknown.body, wrongPassword.body);
  });

  it('refresh-токен в базе только как sha256, срок — 30 дней', async () => {
    const { refreshToken } = (await login('anna@example.com', 'anna-pass')).json();
    assert.ok(refreshToken.length >= 43, 'не меньше 32 случайных байт');
    const rows = await db.select().from(refreshTokens);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].tokenHash, sha256(refreshToken));
    assert.equal(rows[0].userId, 1);
    const days = (rows[0].expiresAt.getTime() - Date.now()) / 86_400_000;
    assert.ok(days > 29.9 && days <= 30, `срок ${days} дней`);
  });

  it('каждый логин — новый refresh-токен', async () => {
    const a = (await login('anna@example.com', 'anna-pass')).json().refreshToken;
    const b = (await login('anna@example.com', 'anna-pass')).json().refreshToken;
    assert.notEqual(a, b);
    assert.equal((await db.select().from(refreshTokens)).length, 2);
  });

  it('без пароля → 400', async () => {
    const res = await app.inject({ method: 'POST', url: '/auth/login', payload: { email: 'anna@example.com' } });
    assert.equal(res.statusCode, 400);
  });
});
