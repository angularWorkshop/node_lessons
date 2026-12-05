import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Router, type Handler } from '../src/router.ts';

const noop: Handler = () => {};

describe('Router.match', () => {
  it('находит статический маршрут', () => {
    const router = new Router().get('/health', noop);
    const result = router.match('GET', '/health');
    assert.equal(result.status, 200);
  });

  it('извлекает параметры пути', () => {
    const router = new Router().get('/rooms/:roomId/bookings/:bookingId', noop);
    const result = router.match('GET', '/rooms/42/bookings/7');
    assert.equal(result.status, 200);
    assert.deepEqual(result.status === 200 && result.params, { roomId: '42', bookingId: '7' });
  });

  it('число сегментов должно совпадать', () => {
    const router = new Router().get('/rooms/:id', noop);
    assert.equal(router.match('GET', '/rooms').status, 404);
    assert.equal(router.match('GET', '/rooms/1/extra').status, 404);
  });

  it('игнорирует завершающий слэш', () => {
    const router = new Router().get('/rooms', noop).get('/rooms/:id', noop);
    assert.equal(router.match('GET', '/rooms/').status, 200);
    assert.equal(router.match('GET', '/rooms/5/').status, 200);
  });

  it('декодирует параметры (percent-encoding)', () => {
    const router = new Router().get('/rooms/:name', noop);
    const result = router.match('GET', '/rooms/%D0%90%D0%BB%D1%8C%D1%84%D0%B0%20%E2%84%961');
    assert.deepEqual(result.status === 200 && result.params, { name: 'Альфа №1' });
  });

  it('статический сегмент важнее параметра, независимо от порядка регистрации', () => {
    const a: Handler = () => {};
    const b: Handler = () => {};
    const router = new Router().get('/rooms/:id', a).get('/rooms/stats', b);
    const stats = router.match('GET', '/rooms/stats');
    const byId = router.match('GET', '/rooms/15');
    assert.equal(stats.status === 200 && stats.handler, b);
    assert.equal(byId.status === 200 && byId.handler, a);
  });

  it('путь совпал, метод нет — 405 и список разрешённых методов', () => {
    const router = new Router().get('/rooms/:id', noop).delete('/rooms/:id', noop).patch('/rooms/:id', noop);
    assert.deepEqual(router.match('POST', '/rooms/1'), { status: 405, allow: ['DELETE', 'GET', 'PATCH'] });
  });

  it('метод сравнивается без учёта регистра', () => {
    const router = new Router().on('get', '/x', noop);
    assert.equal(router.match('GET', '/x').status, 200);
  });

  it('ничего не совпало — 404', () => {
    assert.deepEqual(new Router().get('/rooms', noop).match('GET', '/users'), { status: 404 });
  });
});

