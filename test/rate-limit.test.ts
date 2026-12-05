import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { createDb, type Db } from '../src/db/db.ts';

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

const login = (password: string, remoteAddress = '10.0.0.1') =>
  app.inject({ method: 'POST', url: '/auth/login', remoteAddress, payload: { email: 'anna@example.com', password } });

async function exhaust(remoteAddress = '10.0.0.1') {
  for (let i = 0; i < 5; i++) assert.equal((await login('wrong-pass', remoteAddress)).statusCode, 401, `попытка ${i + 1}`);
}

describe('лимит на POST /auth/login', () => {
  it('5 неудачных попыток — 401, шестая — 429', async () => {
    await exhaust();
    assert.equal((await login('wrong-pass')).statusCode, 429);
  });

  it('429 в нашем формате: { error: { code: "RATE_LIMITED", message } }', async () => {
    await exhaust();
    const body = (await login('wrong-pass')).json();
    assert.equal(body.error.code, 'RATE_LIMITED');
    assert.equal(typeof body.error.message, 'string');
  });

  it('Retry-After — через сколько секунд пробовать снова (1…60)', async () => {
    await exhaust();
    const retryAfter = Number((await login('wrong-pass')).headers['retry-after']);
    assert.ok(Number.isInteger(retryAfter) && retryAfter >= 1 && retryAfter <= 60, `Retry-After: ${retryAfter}`);
  });

  it('после лимита не пускает и с верным паролем — иначе перебор продолжится', async () => {
    await exhaust();
    assert.equal((await login('anna-pass')).statusCode, 429);
  });

  it('клиент видит остаток: X-RateLimit-Limit и X-RateLimit-Remaining', async () => {
    const first = await login('wrong-pass');
    assert.equal(first.headers['x-ratelimit-limit'], '5');
    assert.equal(first.headers['x-ratelimit-remaining'], '4');
  });

  it('счётчик свой у каждого IP', async () => {
    await exhaust('10.0.0.1');
    assert.equal((await login('anna-pass', '10.0.0.2')).statusCode, 200);
  });

  it('другие маршруты лимит не трогает', async () => {
    await exhaust();
    for (let i = 0; i < 10; i++) {
      assert.equal((await app.inject({ method: 'GET', url: '/rooms', remoteAddress: '10.0.0.1' })).statusCode, 200);
    }
  });
});
