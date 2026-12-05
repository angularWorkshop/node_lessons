import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { createDb, type Db } from '../src/db.ts';

let db: Db;
let app: FastifyInstance;

before(async () => {
  db = await createDb();
  await db.exec(`
    INSERT INTO rooms (name, capacity) VALUES ('Бета', 8), ('Альфа', 4), ('Гамма', 8), ('Дельта', 12);
    -- UPDATE переписывает строку в конец таблицы: без явного порядка база вернёт её последней.
    UPDATE rooms SET capacity = 8 WHERE name = 'Бета';
  `);
  app = buildApp(db);
});

after(async () => {
  await app.close();
  await db.close();
});

const list = (sort?: string) => app.inject({ method: 'GET', url: '/rooms', query: sort === undefined ? {} : { sort } });
const names = (res: { json(): unknown }) => (res.json() as { items: Array<{ name: string }> }).items.map((r) => r.name);

function assertBadSort(res: { statusCode: number; json(): unknown }) {
  assert.equal(res.statusCode, 400);
  const { error } = res.json() as { error: { code: string; details?: Array<{ field: string }> } };
  assert.equal(error.code, 'VALIDATION');
  assert.ok(error.details?.some((d) => d.field === 'sort'), 'в details должна быть ошибка поля sort');
}

describe('GET /rooms?sort=: разрешённые значения', () => {
  it('без sort — по id', async () => {
    const res = await list();
    assert.equal(res.statusCode, 200);
    assert.deepEqual(names(res), ['Бета', 'Альфа', 'Гамма', 'Дельта']);
  });

  it('sort=name — по имени', async () => {
    const res = await list('name');
    assert.equal(res.statusCode, 200);
    assert.deepEqual(names(res), ['Альфа', 'Бета', 'Гамма', 'Дельта']);
  });

  it('sort=-capacity — по убыванию, при равной вместимости — по id', async () => {
    const res = await list('-capacity');
    assert.equal(res.statusCode, 200);
    assert.deepEqual(names(res), ['Дельта', 'Бета', 'Гамма', 'Альфа']);
  });
});

describe('GET /rooms?sort=: всё остальное — 400', () => {
  it('неизвестное поле (sort=price) — 400 VALIDATION с полем sort', async () => {
    assertBadSort(await list('price'));
  });

  it('sort=constructor — тоже неизвестное поле (не ключ прототипа объекта)', async () => {
    assertBadSort(await list('constructor'));
  });

  it('SQL-выражение вместо поля — 400, а не «умная» сортировка', async () => {
    assertBadSort(await list('(CASE WHEN (SELECT count(*) FROM rooms) > 3 THEN name END)'));
  });

  it('sort=id; DROP TABLE rooms — 400, таблица на месте', async () => {
    assertBadSort(await list('id; DROP TABLE rooms'));
    const res = await list();
    assert.equal(res.statusCode, 200);
    assert.equal((res.json() as { total: number }).total, 4);
  });
});
