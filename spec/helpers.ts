/**
 * Хелперы для тестов API: меньше копипасты, тесты короче и независимее.
 */
import assert from 'node:assert/strict';
import type { TestContext } from 'node:test';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { RoomStore, type Room, type RoomInput } from '../src/rooms.ts';

export interface TestAppOptions {
  /** Комнаты, которые будут в хранилище до теста (получат id 1, 2, …). */
  rooms?: RoomInput[];
}

/**
 * Свежее приложение со своим хранилищем. Закрывается само после теста (t.after),
 * поэтому в тесте не нужен afterEach. ready() не вызываем: inject() сделает это сам,
 * а до первого запроса в приложение ещё можно добавить маршрут или хук.
 */
export function buildTestApp(t: TestContext, options: TestAppOptions = {}): FastifyInstance {
  const store = new RoomStore();
  for (const room of options.rooms ?? []) store.create(room);
  const app = buildApp({ store });
  t.after(() => app.close());
  return app;
}

let counter = 0;

/**
 * Фикстура: валидные данные комнаты с уникальным именем. Тест указывает только то,
 * что для него важно: makeRoom({ capacity: 0 }) — остальное заполнено корректно.
 */
export function makeRoom(overrides: Partial<RoomInput> = {}): RoomInput {
  counter += 1;
  return { name: `Комната ${counter}`, capacity: 4, equipment: [], ...overrides };
}

/** Создаёт комнату через API и проверяет, что это удалось (201) — иначе тест падает здесь же, с телом ответа. */
export async function createRoom(app: FastifyInstance, overrides: Partial<RoomInput> = {}): Promise<Room> {
  const res = await app.inject({ method: 'POST', url: '/rooms', payload: makeRoom(overrides) });
  assert.equal(res.statusCode, 201, `POST /rooms → ${res.statusCode} ${res.body}`);
  return res.json() as Room;
}
