import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import inject from 'light-my-request';
import { createApp, type App } from '../src/app.ts';
import { RoomStore } from '../src/rooms.ts';

const silent = { error: () => {} };
let app: App;

const request = (opts: Parameters<typeof inject>[1]) => inject((req, res) => void app(req, res), opts);
const list = async (qs: string) => {
  const res = await request({ url: `/rooms${qs}` });
  assert.equal(res.statusCode, 200, `GET /rooms${qs} → ${res.statusCode} ${res.body}`);
  return res.json() as { items: Array<{ id: number; name: string; capacity: number }>; total: number; limit: number; offset: number };
};
const names = (page: { items: Array<{ name: string }> }) => page.items.map((r) => r.name);

beforeEach(() => {
  const store = new RoomStore();
  store.create({ name: 'Альфа', capacity: 4, equipment: ['tv'] });
  store.create({ name: 'Бета', capacity: 8, equipment: ['projector', 'whiteboard'] });
  store.create({ name: 'Гамма', capacity: 12, equipment: ['projector'] });
  store.create({ name: 'Дельта', capacity: 8, equipment: ['whiteboard'] });
  store.create({ name: 'Альфа-2', capacity: 20, equipment: ['projector', 'whiteboard', 'tv'] });
  app = createApp({ store, logger: silent });
});

describe('GET /rooms: неверные параметры — 400 VALIDATION', () => {
  for (const qs of [
    '?minCapacity=abc',
    '?minCapacity=0',
    '?maxCapacity=-1',
    '?limit=0',
    '?limit=101',
    '?limit=1.5',
    '?offset=-1',
    '?sort=price',
    '?minCapacity=10&maxCapacity=5',
    '?equipment=',
    '?limit=5&limit=10',
    '?minCapasity=10',
  ]) {
    it(`${qs}`, async () => {
      const res = await request({ url: `/rooms${qs}` });
      assert.equal(res.statusCode, 400, `GET /rooms${qs} → ${res.statusCode}`);
      const { error } = res.json();
      assert.equal(error.code, 'VALIDATION');
      assert.ok(Array.isArray(error.details) && error.details.length > 0, 'нужны details с полем');
    });
  }
});

