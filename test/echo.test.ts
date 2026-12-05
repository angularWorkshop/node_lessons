import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import inject from 'light-my-request';
import { handler } from '../src/app.ts';

// light-my-request создаёт поддельные req/res и вызывает handler без сети и портов.
// Тот же механизм позже окажется внутри fastify.inject().
const request = (opts: Parameters<typeof inject>[1]) => inject(handler, opts);

describe('/echo', () => {
  it('возвращает JSON с методом, путём и query', async () => {
    const res = await request({ method: 'GET', url: '/echo?room=42&sort=name' });
    assert.equal(res.statusCode, 200);
    assert.equal(res.headers['content-type'], 'application/json; charset=utf-8');
    const data = res.json();
    assert.equal(data.method, 'GET');
    assert.equal(data.path, '/echo');
    assert.deepEqual(data.query, { room: '42', sort: 'name' });
  });

  it('повторяющийся query-параметр становится массивом', async () => {
    const res = await request({ url: '/echo?tag=a&tag=b&one=1' });
    assert.deepEqual(res.json().query, { tag: ['a', 'b'], one: '1' });
  });

  it('отдаёт заголовки запроса (имена в нижнем регистре)', async () => {
    const res = await request({ url: '/echo', headers: { 'X-Request-Id': 'abc-123', Accept: 'application/json' } });
    const { headers } = res.json();
    assert.equal(headers['x-request-id'], 'abc-123');
    assert.equal(headers['accept'], 'application/json');
  });

  it('читает тело запроса целиком', async () => {
    const payload = 'Бронь на 10:00 '.repeat(5000);
    const res = await request({ method: 'POST', url: '/echo', payload, headers: { 'content-type': 'text/plain' } });
    const data = res.json();
    assert.equal(data.method, 'POST');
    assert.equal(data.body, payload);
  });

  it('без тела — пустая строка', async () => {
    const res = await request({ method: 'GET', url: '/echo' });
    assert.equal(res.json().body, '');
  });
});

