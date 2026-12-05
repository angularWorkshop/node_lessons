import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, type Db } from '../src/db.ts';
import { explain } from '../src/explain.ts';
import { loadBulk } from './bulk.ts';

// Проверяем форму плана (какие узлы и индексы), а не стоимость и время: цифры зависят от машины и версии.
let db: Db;
before(async () => {
  db = await createDb();
  await loadBulk(db);
});
after(async () => {
  await db?.close();
});

describe('explain: базовые планы', () => {
  it('поиск по первичному ключу — Index Scan по bookings_pkey (параметр $1 передаётся)', async () => {
    assert.deepEqual(await explain(db, 'SELECT * FROM bookings WHERE id = $1', [42]), {
      nodeTypes: ['Index Scan'],
      relations: ['bookings'],
      indexes: ['bookings_pkey'],
    });
  });

  it('фильтр по колонке без индекса — Seq Scan, индексов нет', async () => {
    assert.deepEqual(await explain(db, 'SELECT * FROM bookings WHERE title = $1', ['Встреча 42']), {
      nodeTypes: ['Seq Scan'],
      relations: ['bookings'],
      indexes: [],
    });
  });

  it('узлы идут сверху вниз: Limit → Sort → Seq Scan', async () => {
    const plan = await explain(db, 'SELECT * FROM bookings WHERE title LIKE $1 ORDER BY starts_at LIMIT 5', ['%1%']);
    assert.deepEqual(plan.nodeTypes, ['Limit', 'Sort', 'Seq Scan']);
  });
});

describe('explain: дерево целиком', () => {
  it('JOIN — обход дочерних узлов: обе таблицы, узел соединения и индекс', async () => {
    const plan = await explain(db, 'SELECT b.id, r.name FROM bookings b JOIN rooms r ON r.id = b.room_id WHERE b.id = $1', [42]);
    assert.deepEqual([...plan.relations].sort(), ['bookings', 'rooms']);
    assert.ok(plan.nodeTypes.some((t) => /Join|Nested Loop/.test(t)), `нет узла соединения: ${plan.nodeTypes}`);
    assert.ok(plan.indexes.includes('bookings_pkey'));
  });

  it('таблицы и индексы без повторов', async () => {
    const plan = await explain(db, 'SELECT a.id FROM bookings a JOIN bookings b ON b.id = a.id WHERE a.id = $1', [42]);
    assert.deepEqual(plan.relations, ['bookings']);
    assert.deepEqual(plan.indexes, ['bookings_pkey']);
  });

  it('EXPLAIN не выполняет запрос: план DELETE есть, строки на месте', async () => {
    const plan = await explain(db, 'DELETE FROM bookings');
    assert.equal(plan.nodeTypes[0], 'ModifyTable');
    const { rows } = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM bookings');
    assert.equal(rows[0].n, 20_000);
  });
});

describe('explain: какие индексы уже есть', () => {
  it('индекс по lower(email) работает только для запроса с lower()', async () => {
    const byLower = await explain(db, 'SELECT id FROM users WHERE lower(email) = lower($1)', ['User5@example.com']);
    assert.deepEqual(byLower.indexes, ['users_email_lower_key']);
    const byEmail = await explain(db, 'SELECT id FROM users WHERE email = $1', ['user5@example.com']);
    assert.deepEqual(byEmail.nodeTypes, ['Seq Scan']);
  });

  it('EXCLUDE из темы 17 создал GiST-индекс, и он ищет брони комнаты', async () => {
    const plan = await explain(db, 'SELECT id FROM bookings WHERE room_id = $1', [3]);
    assert.ok(plan.indexes.includes('bookings_no_overlap'), `план: ${JSON.stringify(plan)}`);
    assert.ok(!plan.nodeTypes.includes('Seq Scan'));
  });
});
