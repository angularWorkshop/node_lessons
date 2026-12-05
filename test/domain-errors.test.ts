import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { AppError, ConflictError, NotFoundError } from '../src/domain-errors.ts';
import { RoomService } from '../src/rooms-service.ts';
import { RoomStore } from '../src/rooms.ts';

let store: RoomStore;
let service: RoomService;

beforeEach(() => {
  store = new RoomStore();
  store.create({ name: 'Альфа', capacity: 4, equipment: [] });
  store.create({ name: 'Бета', capacity: 8, equipment: [] });
  service = new RoomService(store);
});

describe('RoomService — без HTTP', () => {
  it('get несуществующей — NotFoundError (AppError, NOT_FOUND, 404, "Room 99 not found")', () => {
    assert.throws(
      () => service.get(99),
      (err: unknown) =>
        err instanceof NotFoundError &&
        err instanceof AppError &&
        err.code === 'NOT_FOUND' &&
        err.status === 404 &&
        err.message === 'Room 99 not found',
    );
    assert.equal(service.get(2).name, 'Бета');
  });

  it('create: имя обрезается, занятое имя — ConflictError (CONFLICT, 409), хранилище не меняется', () => {
    assert.equal(service.create({ name: '  Гамма ', capacity: 3, equipment: [] }).name, 'Гамма');
    assert.throws(
      () => service.create({ name: 'бета', capacity: 3, equipment: [] }),
      (err: unknown) => err instanceof ConflictError && err.code === 'CONFLICT' && err.status === 409,
    );
    assert.equal(store.list().length, 3);
  });

  it('replace / update / delete несуществующей — NotFoundError', () => {
    assert.throws(() => service.replace(99, { name: 'Икс', capacity: 1, equipment: [] }), NotFoundError);
    assert.throws(() => service.update(99, { capacity: 1 }), NotFoundError);
    assert.throws(() => service.delete(99), NotFoundError);
  });

  it('переименование в чужое имя — ConflictError, в своё — можно', () => {
    assert.throws(() => service.update(1, { name: 'БЕТА' }), ConflictError);
    assert.equal(service.update(2, { name: 'бета' }).name, 'бета');
    assert.equal(service.replace(1, { name: 'Альфа', capacity: 10, equipment: [] }).capacity, 10);
  });
});

describe('HTTP: доменные ошибки → статусы', () => {
  let app: FastifyInstance;
  afterEach(() => app.close());

  it('GET /rooms/99 — 404 ровно { error: { code: NOT_FOUND, message: "Room 99 not found" } }', async () => {
    app = buildApp({ store });
    const res = await app.inject({ method: 'GET', url: '/rooms/99' });
    assert.equal(res.statusCode, 404);
    assert.deepEqual(res.json(), { error: { code: 'NOT_FOUND', message: 'Room 99 not found' } });
  });

  it('POST с занятым именем — 409 CONFLICT, DELETE несуществующей — 404', async () => {
    app = buildApp({ store });
    const dup = await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'альфа', capacity: 2 } });
    assert.equal(dup.statusCode, 409);
    assert.equal(dup.json().error.code, 'CONFLICT');
    assert.equal((await app.inject({ method: 'DELETE', url: '/rooms/99' })).statusCode, 404);
  });

  it('любой наследник AppError → его статус, код и details: обработчик не перечисляет классы', async () => {
    class RoomUnderMaintenanceError extends AppError {
      constructor() {
        super('Room is under maintenance', { code: 'ROOM_MAINTENANCE', status: 423, details: { until: '2026-12-31' } });
      }
    }
    app = buildApp({ store });
    app.register(async (child) => {
      child.get('/maintenance', async () => {
        throw new RoomUnderMaintenanceError();
      });
    });
    const res = await app.inject({ method: 'GET', url: '/maintenance' });
    assert.equal(res.statusCode, 423);
    assert.deepEqual(res.json(), {
      error: { code: 'ROOM_MAINTENANCE', message: 'Room is under maintenance', details: { until: '2026-12-31' } },
    });
  });

  it('cause доменной ошибки клиенту не уходит', async () => {
    app = buildApp({ store });
    app.register(async (child) => {
      child.get('/conflict', async () => {
        throw new ConflictError('Room is busy', { cause: new Error('duplicate key value violates unique constraint "rooms_name_key"') });
      });
    });
    const res = await app.inject({ method: 'GET', url: '/conflict' });
    assert.equal(res.statusCode, 409);
    assert.deepEqual(res.json(), { error: { code: 'CONFLICT', message: 'Room is busy' } });
    assert.ok(!res.body.includes('rooms_name_key'));
  });
});
