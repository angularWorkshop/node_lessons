import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { buildApp } from '../src/app.ts';
import { createDb, type Db } from '../src/db.ts';

let db: Db;
let app: FastifyInstance;

beforeEach(async () => {
  db = await createDb();
  app = buildApp(db, { readyTimeoutMs: 50 });
});

afterEach(async () => {
  await app.close();
  if (!db.$client.closed) await db.$client.close();
});

/** Запрос, который обязан ответить быстро: зависший /ready не должен вешать и тест. */
async function within(ms: number, request: Promise<LightMyRequestResponse>): Promise<LightMyRequestResponse> {
  let timer: NodeJS.Timeout | undefined;
  const guard = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`нет ответа за ${ms} мс`)), ms);
  });
  try {
    return await Promise.race([request, guard]);
  } finally {
    clearTimeout(timer);
  }
}

describe('/health — liveness', () => {
  it('200 { status: "ok" } и Cache-Control: no-store', async () => {
    const res = await app.inject({ url: '/health' });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { status: 'ok' });
    assert.equal(res.headers['cache-control'], 'no-store');
  });

  it('не зависит от БД: отвечает 200 и при закрытой базе', async () => {
    await db.$client.close();
    const res = await app.inject({ url: '/health' });
    assert.equal(res.statusCode, 200);
  });
});

describe('/ready — readiness', () => {
  it('БД отвечает — 200 { status: "ready", checks: { db: "ok" } }, no-store', async () => {
    const res = await app.inject({ url: '/ready' });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { status: 'ready', checks: { db: 'ok' } });
    assert.equal(res.headers['cache-control'], 'no-store');
  });

  it('БД недоступна — 503 { status: "not_ready", checks: { db: "fail" } } без подробностей ошибки', async () => {
    await db.$client.close();
    const res = await app.inject({ url: '/ready' });
    assert.equal(res.statusCode, 503);
    assert.deepEqual(res.json(), { status: 'not_ready', checks: { db: 'fail' } });
  });

  it('БД зависла — 503 по таймауту, а не вечное ожидание', async () => {
    const client = db.$client as unknown as { query: (...args: unknown[]) => Promise<unknown> };
    client.query = () => new Promise(() => {});
    const res = await within(1000, app.inject({ url: '/ready' }));
    assert.equal(res.statusCode, 503);
    assert.deepEqual(res.json().checks, { db: 'fail' });
  });

  it('проверка выполняется на каждый запрос: БД ожила — снова 200', async () => {
    const client = db.$client as unknown as { query: (...args: unknown[]) => Promise<unknown> };
    const original = client.query;
    client.query = () => Promise.reject(new Error('connection refused'));
    assert.equal((await app.inject({ url: '/ready' })).statusCode, 503);
    client.query = original;
    assert.equal((await app.inject({ url: '/ready' })).statusCode, 200);
  });
});
