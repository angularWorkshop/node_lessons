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

describe('GET /rooms: фильтры', () => {
  it('без параметров — все комнаты по id и конверт с total/limit/offset', async () => {
    const page = await list('');
    assert.deepEqual(names(page), ['Альфа', 'Бета', 'Гамма', 'Дельта', 'Альфа-2']);
    assert.equal(page.total, 5);
    assert.equal(page.limit, 20);
    assert.equal(page.offset, 0);
  });

  it('minCapacity и maxCapacity — включительно', async () => {
    assert.deepEqual(names(await list('?minCapacity=8')), ['Бета', 'Гамма', 'Дельта', 'Альфа-2']);
    assert.deepEqual(names(await list('?minCapacity=8&maxCapacity=12')), ['Бета', 'Гамма', 'Дельта']);
  });

  it('equipment повторяется, и комната должна иметь всё перечисленное', async () => {
    assert.deepEqual(names(await list('?equipment=projector')), ['Бета', 'Гамма', 'Альфа-2']);
    assert.deepEqual(names(await list('?equipment=projector&equipment=whiteboard')), ['Бета', 'Альфа-2']);
  });

  it('q — подстрока имени без учёта регистра', async () => {
    assert.deepEqual(names(await list('?q=%D0%B0%D0%BB%D1%8C%D1%84')), ['Альфа', 'Альфа-2']); // «альф»
  });

  it('фильтры комбинируются, total считается после фильтров', async () => {
    const page = await list('?equipment=whiteboard&minCapacity=10');
    assert.deepEqual(names(page), ['Альфа-2']);
    assert.equal(page.total, 1);
  });
});

describe('GET /rooms: сортировка', () => {
  it('по вместимости по возрастанию, при равенстве — по id', async () => {
    assert.deepEqual(names(await list('?sort=capacity')), ['Альфа', 'Бета', 'Дельта', 'Гамма', 'Альфа-2']);
  });

  it('минус — по убыванию; равные всё равно по id', async () => {
    assert.deepEqual(names(await list('?sort=-capacity')), ['Альфа-2', 'Гамма', 'Бета', 'Дельта', 'Альфа']);
  });

  it('по имени и по имени в обратном порядке', async () => {
    assert.deepEqual(names(await list('?sort=name')), ['Альфа', 'Альфа-2', 'Бета', 'Гамма', 'Дельта']);
    assert.deepEqual(names(await list('?sort=-name')), ['Дельта', 'Гамма', 'Бета', 'Альфа-2', 'Альфа']);
  });
});

describe('GET /rooms: пагинация', () => {
  it('limit и offset режут отсортированный список, total — полный', async () => {
    const page = await list('?sort=name&limit=2&offset=1');
    assert.deepEqual(names(page), ['Альфа-2', 'Бета']);
    assert.equal(page.total, 5);
    assert.equal(page.limit, 2);
    assert.equal(page.offset, 1);
  });

  it('offset за концом — пустая страница, но total честный', async () => {
    const page = await list('?offset=10');
    assert.deepEqual(page.items, []);
    assert.equal(page.total, 5);
  });

  it('страницы покрывают весь список без повторов и пропусков', async () => {
    const seen: string[] = [];
    for (let offset = 0; offset < 5; offset += 2) {
      seen.push(...names(await list(`?sort=capacity&limit=2&offset=${offset}`)));
    }
    assert.deepEqual(seen, names(await list('?sort=capacity')));
  });
});

