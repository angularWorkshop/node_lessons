import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { createDb, type Db } from '../src/db/db.ts';
import { refreshTokens } from '../src/db/schema.ts';

let db: Db;
let app: FastifyInstance;
beforeEach(async () => {
  db = await createDb();
  app = buildApp(db);
  for (const who of ['anna', 'boris']) {
    await app.inject({ method: 'POST', url: '/auth/register', payload: { email: `${who}@example.com`, password: `${who}-pass` } });
  }
});
afterEach(async () => {
  await app.close();
  await db.$client.close();
});

const login = async (who: string): Promise<{ accessToken: string; refreshToken: string }> =>
  (await app.inject({ method: 'POST', url: '/auth/login', payload: { email: `${who}@example.com`, password: `${who}-pass` } })).json();
const refresh = (refreshToken: string) => app.inject({ method: 'POST', url: '/auth/refresh', payload: { refreshToken } });

describe('POST /auth/refresh', () => {
  it('200: новая пара, refresh-токен другой', async () => {
    const { refreshToken } = await login('anna');
    const res = await refresh(refreshToken);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(Object.keys(res.json()).sort(), ['accessToken', 'refreshToken']);
    assert.notEqual(res.json().refreshToken, refreshToken);
  });

  it('новый accessToken — того же пользователя', async () => {
    const { refreshToken } = await login('anna');
    const { accessToken } = (await refresh(refreshToken)).json();
    const payload = app.jwt.verify<{ sub: number; email: string }>(accessToken);
    assert.equal(payload.sub, 1);
    assert.equal(payload.email, 'anna@example.com');
  });

  it('старый токен после ротации → 401 UNAUTHORIZED', async () => {
    const { refreshToken } = await login('anna');
    await refresh(refreshToken);
    const res = await refresh(refreshToken);
    assert.equal(res.statusCode, 401);
    assert.equal(res.json().error.code, 'UNAUTHORIZED');
  });

  it('повторное использование отзывает и выданный после ротации токен', async () => {
    const first = await login('anna');
    const second = (await refresh(first.refreshToken)).json();
    assert.equal((await refresh(first.refreshToken)).statusCode, 401); // украденный старый токен
    assert.equal((await refresh(second.refreshToken)).statusCode, 401); // и «честный» новый больше не работает
  });

  it('отзыв касается только этого пользователя', async () => {
    const anna = await login('anna');
    const boris = await login('boris');
    await refresh(anna.refreshToken);
    await refresh(anna.refreshToken);
    assert.equal((await refresh(boris.refreshToken)).statusCode, 200);
  });

  it('неизвестный токен → 401', async () => {
    assert.equal((await refresh('no-such-token')).statusCode, 401);
  });

  it('истёкший токен → 401', async () => {
    const { refreshToken } = await login('anna');
    await db.update(refreshTokens).set({ expiresAt: sql`now() - interval '1 second'` });
    assert.equal((await refresh(refreshToken)).statusCode, 401);
  });

  it('без тела → 400', async () => {
    assert.equal((await app.inject({ method: 'POST', url: '/auth/refresh' })).statusCode, 400);
  });
});
