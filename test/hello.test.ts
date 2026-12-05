import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import inject from 'light-my-request';
import { handler } from '../src/app.ts';

// light-my-request создаёт поддельные req/res и вызывает handler без сети и портов.
// Тот же механизм позже окажется внутри fastify.inject().
const request = (opts: Parameters<typeof inject>[1]) => inject(handler, opts);

describe('GET /', () => {
  it('отвечает 200 и текстом Hello, World!', async () => {
    const res = await request({ method: 'GET', url: '/' });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body, 'Hello, World!');
  });

  it('ставит Content-Type text/plain с кодировкой', async () => {
    const res = await request({ method: 'GET', url: '/' });
    assert.equal(res.headers['content-type'], 'text/plain; charset=utf-8');
  });

  it('другой метод — 405 с заголовком Allow', async () => {
    const res = await request({ method: 'POST', url: '/' });
    assert.equal(res.statusCode, 405);
    assert.equal(res.headers['allow'], 'GET');
    assert.equal(res.body, 'Method Not Allowed');
  });
});

describe('GET /hello', () => {
  it('берёт имя из query-параметра name', async () => {
    const res = await request({ method: 'GET', url: '/hello?name=Ann' });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body, 'Hello, Ann!');
  });

  it('без имени или с пустым именем — World', async () => {
    assert.equal((await request({ url: '/hello' })).body, 'Hello, World!');
    assert.equal((await request({ url: '/hello?name=' })).body, 'Hello, World!');
    assert.equal((await request({ url: '/hello?name=%20%20' })).body, 'Hello, World!');
  });

  it('декодирует percent-encoding и считает Content-Length в байтах', async () => {
    const res = await request({ url: '/hello?name=%D0%90%D0%BD%D1%8F' });
    assert.equal(res.body, 'Hello, Аня!');
    assert.equal(res.headers['content-length'], String(Buffer.byteLength('Hello, Аня!')));
  });

  it('DELETE /hello — 405', async () => {
    const res = await request({ method: 'DELETE', url: '/hello?name=Ann' });
    assert.equal(res.statusCode, 405);
    assert.equal(res.headers['allow'], 'GET');
  });
});

describe('неизвестный путь', () => {
  it('404 Not Found', async () => {
    const res = await request({ url: '/rooms' });
    assert.equal(res.statusCode, 404);
    assert.equal(res.body, 'Not Found');
  });

  it('путь сравнивается без query-строки', async () => {
    const res = await request({ url: '/?utm_source=mail' });
    assert.equal(res.statusCode, 200);
  });
});
