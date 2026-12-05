import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { RoomStore, type Room } from '../src/rooms.ts';
import { UserStore } from '../src/users.ts';

/** Хранилище, которое отдаёт комнаты со служебным полем, — как строка из БД с лишними колонками. */
class LeakyRoomStore extends RoomStore {
  private leak = (room: Room) => ({ ...room, internalNote: 'ключ от переговорки под ковриком' });
  override list(): Room[] {
    return super.list().map(this.leak);
  }
  override get(id: number): Room | undefined {
    const room = super.get(id);
    return room && this.leak(room);
  }
  override create(input: Omit<Room, 'id'>): Room {
    return this.leak(super.create(input));
  }
  override update(id: number, patch: Partial<Omit<Room, 'id'>>): Room | undefined {
    const room = super.update(id, patch);
    return room && this.leak(room);
  }
}

let app: FastifyInstance;

beforeEach(() => {
  const store = new LeakyRoomStore();
  store.create({ name: 'Альфа', capacity: 4, equipment: ['tv'] });
  const users = new UserStore();
  users.create({ email: 'admin@example.com', role: 'admin', passwordHash: 'scrypt$salt$hash-admin' });
  users.create({ email: 'anna@example.com', role: 'user', passwordHash: 'scrypt$salt$hash-anna' });
  app = buildApp({ store, users });
});

afterEach(() => app.close());

describe('пользователи: passwordHash не утекает', () => {
  it('GET /users/2 — ровно { id, email, role }', async () => {
    const res = await app.inject({ method: 'GET', url: '/users/2' });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { id: 2, email: 'anna@example.com', role: 'user' });
    assert.ok(!res.body.includes('hash'), 'в теле ответа не должно быть хэша');
  });

  it('GET /users — { items, total }, в элементах нет passwordHash', async () => {
    const res = await app.inject({ method: 'GET', url: '/users' });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), {
      items: [
        { id: 1, email: 'admin@example.com', role: 'admin' },
        { id: 2, email: 'anna@example.com', role: 'user' },
      ],
      total: 2,
    });
  });

  it('GET /users/99 — 404 в формате { error }: схема 200 не трогает ответы с ошибкой', async () => {
    const res = await app.inject({ method: 'GET', url: '/users/99' });
    assert.equal(res.statusCode, 404);
    assert.equal(res.json().error.code, 'NOT_FOUND');
  });
});

describe('комнаты: в ответе только поля из схемы', () => {
  it('GET /rooms/1 — без служебного internalNote', async () => {
    const res = await app.inject({ method: 'GET', url: '/rooms/1' });
    assert.deepEqual(res.json(), { id: 1, name: 'Альфа', capacity: 4, equipment: ['tv'] });
  });

  it('GET /rooms — элементы конверта без internalNote', async () => {
    const res = await app.inject({ method: 'GET', url: '/rooms' });
    assert.deepEqual(res.json(), {
      items: [{ id: 1, name: 'Альфа', capacity: 4, equipment: ['tv'] }],
      total: 1,
      limit: 20,
      offset: 0,
    });
  });

  it('POST /rooms (201) и PATCH /rooms/1 (200) — тоже без internalNote', async () => {
    const created = await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Бета', capacity: 8 } });
    assert.equal(created.statusCode, 201);
    assert.deepEqual(created.json(), { id: 2, name: 'Бета', capacity: 8, equipment: [] });
    const patched = await app.inject({ method: 'PATCH', url: '/rooms/1', payload: { capacity: 5 } });
    assert.deepEqual(patched.json(), { id: 1, name: 'Альфа', capacity: 5, equipment: ['tv'] });
  });

  it('ошибка валидации по-прежнему в формате { error } со всеми деталями', async () => {
    const res = await app.inject({ method: 'POST', url: '/rooms', payload: { capacity: 0 } });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.code, 'VALIDATION');
    assert.equal(res.json().error.details.length, 2);
  });
});
