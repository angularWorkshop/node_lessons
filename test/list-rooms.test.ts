import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, type Db } from '../src/db.ts';
import { listRooms, type ListQuery } from '../src/rooms.ts';

// Тесты только читают, поэтому база и данные — одни на весь файл.
let db: Db;
before(async () => {
  db = await createDb();
  await db.exec(`
    INSERT INTO rooms (name, capacity, equipment) VALUES
      ('Альфа',    4, '{tv}'),
      ('Бета',     8, '{projector,whiteboard}'),
      ('Гамма',   12, '{projector}'),
      ('Дельта',   8, '{whiteboard}'),
      ('Альфа-2', 20, '{projector,whiteboard,tv}');
  `);
});
after(async () => {
  await db?.close();
});

const names = async (query: ListQuery) => (await listRooms(db, query)).items.map((r) => r.name);

describe('listRooms: фильтры', () => {
  it('без параметров — все комнаты по id и конверт { items, total, limit: 20, offset: 0 }', async () => {
    const page = await listRooms(db);
    assert.deepEqual(page.items[0], { id: 1, name: 'Альфа', capacity: 4, equipment: ['tv'] });
    assert.deepEqual(page.items.map((r) => r.name), ['Альфа', 'Бета', 'Гамма', 'Дельта', 'Альфа-2']);
    assert.equal(page.total, 5);
    assert.equal(page.limit, 20);
    assert.equal(page.offset, 0);
  });

  it('minCapacity и maxCapacity — включительно', async () => {
    assert.deepEqual(await names({ minCapacity: 8 }), ['Бета', 'Гамма', 'Дельта', 'Альфа-2']);
    assert.deepEqual(await names({ minCapacity: 8, maxCapacity: 12 }), ['Бета', 'Гамма', 'Дельта']);
  });

  it('equipment — комната должна иметь всё перечисленное', async () => {
    assert.deepEqual(await names({ equipment: ['projector'] }), ['Бета', 'Гамма', 'Альфа-2']);
    assert.deepEqual(await names({ equipment: ['projector', 'whiteboard'] }), ['Бета', 'Альфа-2']);
  });

  it('q — подстрока имени без учёта регистра', async () => {
    assert.deepEqual(await names({ q: 'альф' }), ['Альфа', 'Альфа-2']);
    assert.deepEqual(await names({ q: 'ЕТА' }), ['Бета']);
  });

  it('фильтры комбинируются, total считается после фильтров', async () => {
    const page = await listRooms(db, { equipment: ['whiteboard'], minCapacity: 10 });
    assert.deepEqual(page.items.map((r) => r.name), ['Альфа-2']);
    assert.equal(page.total, 1);
  });
});

describe('listRooms: сортировка', () => {
  it('capacity — по возрастанию, при равенстве по id', async () => {
    assert.deepEqual(await names({ sort: 'capacity' }), ['Альфа', 'Бета', 'Дельта', 'Гамма', 'Альфа-2']);
  });

  it('-capacity — по убыванию, равные всё равно по id по возрастанию', async () => {
    assert.deepEqual(await names({ sort: '-capacity' }), ['Альфа-2', 'Гамма', 'Бета', 'Дельта', 'Альфа']);
  });

  it('name и -name', async () => {
    assert.deepEqual(await names({ sort: 'name' }), ['Альфа', 'Альфа-2', 'Бета', 'Гамма', 'Дельта']);
    assert.deepEqual(await names({ sort: '-name' }), ['Дельта', 'Гамма', 'Бета', 'Альфа-2', 'Альфа']);
  });
});

describe('listRooms: пагинация', () => {
  it('sort=name, limit=2, offset=1 → Альфа-2, Бета; total 5', async () => {
    const page = await listRooms(db, { sort: 'name', limit: 2, offset: 1 });
    assert.deepEqual(page.items.map((r) => r.name), ['Альфа-2', 'Бета']);
    assert.equal(page.total, 5);
    assert.equal(page.limit, 2);
    assert.equal(page.offset, 1);
  });

  it('offset за концом списка — пустой items, но total честный', async () => {
    const page = await listRooms(db, { offset: 10 });
    assert.deepEqual(page.items, []);
    assert.equal(page.total, 5);
  });

  it('страницы по 2 при сортировке по capacity покрывают список без повторов и пропусков', async () => {
    const seen: string[] = [];
    for (let offset = 0; offset < 5; offset += 2) {
      seen.push(...(await names({ sort: 'capacity', limit: 2, offset })));
    }
    assert.deepEqual(seen, ['Альфа', 'Бета', 'Дельта', 'Гамма', 'Альфа-2']);
  });
});
