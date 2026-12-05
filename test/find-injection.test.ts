import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { createDb, type Db } from '../src/db.ts';
import { recordQueries } from './helpers.ts';

// Тесты только читают данные, поэтому одна база на весь файл: свежая PGlite стоит ~0,7 с.
let db: Db;
let app: FastifyInstance;

const ROOMS: Array<[string, number]> = [
  ['Альфа', 4],
  ['Бета', 8],
  ['Гамма', 12],
  ["O'Neil Hall", 6],
  ['Zoom 100%', 10],
  ['Open_Space', 30],
];

before(async () => {
  db = await createDb();
  for (const [name, capacity] of ROOMS) {
    await db.query('INSERT INTO rooms (name, capacity) VALUES ($1, $2)', [name, capacity]);
  }
  app = buildApp(db);
});

after(async () => {
  await app.close();
  await db.close();
});

async function search(query: Record<string, string>) {
  const res = await app.inject({ method: 'GET', url: '/rooms', query });
  assert.equal(res.statusCode, 200, `GET /rooms ${JSON.stringify(query)} → ${res.statusCode} ${res.body}`);
  return res.json() as { items: Array<{ id: number; name: string }>; total: number; limit: number; offset: number };
}
const names = (page: { items: Array<{ name: string }> }) => page.items.map((r) => r.name);

describe('GET /rooms: поиск', () => {
  it('без параметров — все комнаты по id в конверте { items, total, limit, offset }', async () => {
    const page = await search({});
    assert.deepEqual(names(page), ROOMS.map(([name]) => name));
    assert.equal(page.total, 6);
    assert.equal(page.limit, 20);
    assert.equal(page.offset, 0);
  });

  it('q ищет подстроку имени без учёта регистра', async () => {
    assert.deepEqual(names(await search({ q: 'аль' })), ['Альфа']);
    assert.deepEqual(names(await search({ q: 'ZOOM' })), ['Zoom 100%']);
  });

  it('q, minCapacity и пагинация вместе: total считается до limit/offset', async () => {
    const page = await search({ q: 'o', minCapacity: '8', limit: '1', offset: '1' });
    assert.deepEqual(names(page), ['Open_Space']);
    assert.equal(page.total, 2);
  });
});

describe('GET /rooms: ввод пользователя — это данные, а не SQL', () => {
  it("апостроф в q — обычный символ: O'Neil находится, запрос не ломается", async () => {
    assert.deepEqual(names(await search({ q: "O'Neil" })), ["O'Neil Hall"]);
  });

  it("q = ' OR 1=1 -- не превращается в условие и ничего не находит", async () => {
    const page = await search({ q: "' OR 1=1 --" });
    assert.deepEqual(page.items, []);
    assert.equal(page.total, 0);
  });

  it('% и _ в q ищутся буквально, а не как шаблоны LIKE', async () => {
    assert.deepEqual(names(await search({ q: '%' })), ['Zoom 100%']);
    assert.deepEqual(names(await search({ q: '_' })), ['Open_Space']);
  });

  it('значение q не попадает в текст SQL — только в параметры', async () => {
    const spy = recordQueries(db);
    try {
      await search({ q: 'метка-поиска', minCapacity: '2' });
    } finally {
      spy.stop();
    }
    assert.ok(spy.calls.length > 0, 'запросов к базе не было');
    for (const call of spy.calls) {
      assert.ok(!call.sql.includes('метка-поиска'), `значение q оказалось в тексте SQL:\n${call.sql}`);
    }
    assert.ok(
      spy.calls.some((c) => c.params.some((p) => String(p).includes('метка-поиска'))),
      'значение q должно уйти в базу параметром',
    );
  });

  it("q = '; DROP TABLE rooms; -- — просто текст: ответ 200, таблица на месте", async () => {
    const page = await search({ q: "'; DROP TABLE rooms; --" });
    assert.equal(page.total, 0);
    assert.equal((await search({})).total, 6);
  });
});
