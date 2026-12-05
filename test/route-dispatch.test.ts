import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import inject from 'light-my-request';
import { Router, sendJson, type Handler } from '../src/router.ts';

const silent = { error: () => {} };
const noop: Handler = () => {};

/** Обработчик, который возвращает в JSON, что ему передали. */
const echo =
  (name: string): Handler =>
  (_req, res, { params, query }) =>
    sendJson(res, 200, { route: name, params, query: Object.fromEntries(query) });

describe('Router.handle', () => {
  const router = new Router({ logger: silent })
    .get('/rooms/:id', echo('room'))
    .get('/rooms/stats', echo('stats'))
    .delete('/rooms/:id', (_req, res) => void res.writeHead(204).end())
    .get('/boom', () => {
      throw new Error('secret SQL details');
    })
    .get('/async-boom', async () => {
      await new Promise((r) => setTimeout(r, 5));
      throw new Error('secret async details');
    });
  const request = (opts: Parameters<typeof inject>[1]) => inject((req, res) => void router.handle(req, res), opts);

  it('передаёт в обработчик params и query', async () => {
    const res = await request({ method: 'GET', url: '/rooms/42?view=full' });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { route: 'room', params: { id: '42' }, query: { view: 'full' } });
  });

  it('статический маршрут побеждает параметрический', async () => {
    const res = await request({ url: '/rooms/stats' });
    assert.equal(res.json().route, 'stats');
  });

  it('404 в JSON-формате ошибки', async () => {
    const res = await request({ url: '/nope' });
    assert.equal(res.statusCode, 404);
    assert.equal(res.headers['content-type'], 'application/json; charset=utf-8');
    assert.equal(res.json().error.code, 'NOT_FOUND');
  });

  it('405 с заголовком Allow', async () => {
    const res = await request({ method: 'PUT', url: '/rooms/1' });
    assert.equal(res.statusCode, 405);
    assert.equal(res.headers['allow'], 'DELETE, GET');
    assert.equal(res.json().error.code, 'METHOD_NOT_ALLOWED');
  });

  it('битый percent-encoding в параметре — 400, а не падение', async () => {
    const res = await request({ url: '/rooms/%E0%A4%A' });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.code, 'BAD_REQUEST');
  });

  it('исключение в обработчике — 500 без деталей', async () => {
    const res = await request({ url: '/boom' });
    assert.equal(res.statusCode, 500);
    assert.deepEqual(res.json(), { error: { code: 'INTERNAL', message: 'Internal Server Error' } });
  });

  it('отклонённый промис в async-обработчике — тоже 500', async () => {
    const res = await request({ url: '/async-boom' });
    assert.equal(res.statusCode, 500);
    assert.doesNotMatch(res.body, /secret/);
  });
});
