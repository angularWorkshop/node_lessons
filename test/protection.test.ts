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
});
afterEach(async () => {
  await app.close();
  await db.$client.close();
});

const FRONT = 'http://localhost:5173';
const preflight = (origin: string, target = app) =>
  target.inject({
    method: 'OPTIONS',
    url: '/bookings/1',
    headers: { origin, 'access-control-request-method': 'DELETE', 'access-control-request-headers': 'authorization' },
  });

describe('CORS', () => {
  it('preflight с разрешённого источника → 204 и разрешения на DELETE и Authorization', async () => {
    const res = await preflight(FRONT);
    assert.equal(res.statusCode, 204);
    assert.equal(res.headers['access-control-allow-origin'], FRONT);
    assert.match(String(res.headers['access-control-allow-methods']), /DELETE/);
    assert.match(String(res.headers['access-control-allow-headers']), /authorization/i);
    assert.equal(res.headers['access-control-max-age'], '600');
  });

  it('обычный GET с разрешённого источника: Access-Control-Allow-Origin и Vary: Origin', async () => {
    const res = await app.inject({ method: 'GET', url: '/rooms', headers: { origin: FRONT } });
    assert.equal(res.headers['access-control-allow-origin'], FRONT);
    assert.match(String(res.headers.vary), /Origin/i);
  });

  it('чужой источник не получает Access-Control-Allow-Origin (и никогда не «*»)', async () => {
    for (const res of [
      await preflight('https://evil.example'),
      await app.inject({ method: 'GET', url: '/rooms', headers: { origin: 'https://evil.example' } }),
    ]) {
      assert.equal(res.headers['access-control-allow-origin'], undefined);
    }
  });

  it('список источников — из опций buildApp', async () => {
    const custom = buildApp(db, { corsOrigins: ['https://app.example.com'] });
    try {
      assert.equal((await preflight('https://app.example.com', custom)).headers['access-control-allow-origin'], 'https://app.example.com');
      assert.equal((await preflight(FRONT, custom)).headers['access-control-allow-origin'], undefined);
    } finally {
      await custom.close();
    }
  });
});

describe('заголовки безопасности', () => {
  it('на обычном ответе и на ошибке: nosniff, X-Frame-Options, HSTS, CSP', async () => {
    for (const url of ['/health', '/no-such-route']) {
      const res = await app.inject({ method: 'GET', url });
      assert.equal(res.headers['x-content-type-options'], 'nosniff', url);
      assert.ok(res.headers['x-frame-options'], `${url}: X-Frame-Options`);
      assert.ok(res.headers['strict-transport-security'], `${url}: Strict-Transport-Security`);
      assert.ok(res.headers['content-security-policy'], `${url}: Content-Security-Policy`);
    }
  });
});

describe('лимит тела', () => {
  it('тело больше 16 КиБ → 413 PAYLOAD_TOO_LARGE в нашем формате', async () => {
    const payload = { email: 'anna@example.com', password: 'x'.repeat(20 * 1024) };
    const res = await app.inject({ method: 'POST', url: '/auth/register', payload });
    assert.equal(res.statusCode, 413);
    assert.equal(res.json().error.code, 'PAYLOAD_TOO_LARGE');
  });

  it('тело в пределах лимита доходит до проверки схемы (400, а не 413)', async () => {
    const payload = { email: 'anna@example.com', password: 'x'.repeat(10 * 1024) };
    const res = await app.inject({ method: 'POST', url: '/auth/register', payload });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.code, 'VALIDATION');
  });
});
