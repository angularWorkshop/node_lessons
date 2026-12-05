import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Api, assertError, startApp } from './helpers.ts';

let api: Api;
before(async () => {
  api = await startApp();
});
after(async () => {
  await api.close();
});

describe('служебное', () => {
  it('GET /health → 200 { status: "ok" } без токена', async () => {
    const res = await api.get('/health');
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { status: 'ok' });
  });

  it('неизвестный маршрут → 404 NOT_FOUND в едином формате', async () => {
    assertError(await api.get('/no-such-route'), 404, 'NOT_FOUND');
  });

  it('неизвестный метод на существующем пути → 404 NOT_FOUND', async () => {
    assertError(await api.req('PUT', '/health'), 404, 'NOT_FOUND');
  });

  it('битый JSON в теле → 400 VALIDATION', async () => {
    assertError(await api.req('POST', '/auth/login', { raw: '{"email": ' }), 400, 'VALIDATION');
  });

  it('GET /openapi.json → OpenAPI 3 с основными путями, без токена', async () => {
    const res = await api.get('/openapi.json');
    assert.equal(res.statusCode, 200);
    const doc = res.json();
    assert.match(String(doc.openapi), /^3\./);
    for (const path of ['/auth/register', '/auth/login', '/rooms', '/bookings']) {
      assert.ok(doc.paths && path in doc.paths, `в paths нет ${path}`);
    }
  });
});
