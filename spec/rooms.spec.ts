/**
 * Тесты CRUD комнат через app.inject(). Этот файл пишешь ты; грейдер (test/grader.test.ts)
 * запускает его на настоящем коде и на «мутантах» — копиях src/ с подложенными ошибками.
 * Запустить только свои тесты: npm run test:spec
 */
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { RoomStore } from '../src/rooms.ts';

let app: FastifyInstance;

// Свежее приложение и хранилище на каждый тест: тесты не зависят друг от друга.
beforeEach(() => {
  const store = new RoomStore();
  store.create({ name: 'Альфа', capacity: 4, equipment: ['tv'] });
  store.create({ name: 'Бета', capacity: 8, equipment: [] });
  app = buildApp({ store });
});

afterEach(() => app.close());

describe('GET', () => {
  it('GET /rooms — конверт со всеми комнатами', async () => {
    const res = await app.inject({ method: 'GET', url: '/rooms' });
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().total, 2);
  });

  // TODO: GET /rooms/1 — 200 и комната; GET /rooms/99 — 404 NOT_FOUND
});

// TODO: POST — 201, заголовок Location и тело; занятое имя (в другом регистре) — 409, комната не создаётся
// TODO: PATCH — неверное тело даёт 400 и ничего не меняет; корректный PATCH меняет только переданное
// TODO: PUT — замена целиком
// TODO: DELETE — 204, после него GET даёт 404
