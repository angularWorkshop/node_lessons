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
 * TODO: свежее приложение со своим RoomStore:
 *  - положи в хранилище options.rooms;
 *  - buildApp({ store });
 *  - t.after(() => app.close()) — приложение закрывается само после теста;
 *  - ready() НЕ вызывай: inject() сделает это сам, а тест ещё может добавить маршрут.
 */
export function buildTestApp(t: TestContext, options: TestAppOptions = {}): FastifyInstance {
  void t;
  void options;
  void buildApp;
  void RoomStore;
  throw new Error('TODO: buildTestApp');
}

/**
 * TODO: фикстура — валидные данные комнаты с УНИКАЛЬНЫМ именем (счётчик в модуле),
 * capacity 4, equipment []; overrides перекрывают значения по умолчанию.
 */
export function makeRoom(overrides: Partial<RoomInput> = {}): RoomInput {
  void overrides;
  throw new Error('TODO: makeRoom');
}

/**
 * TODO: POST /rooms с makeRoom(overrides); если статус не 201 — assert.equal упадёт
 * с сообщением, где есть тело ответа; вернуть созданную комнату (res.json()).
 */
export async function createRoom(app: FastifyInstance, overrides: Partial<RoomInput> = {}): Promise<Room> {
  void app;
  void overrides;
  void assert;
  throw new Error('TODO: createRoom');
}
