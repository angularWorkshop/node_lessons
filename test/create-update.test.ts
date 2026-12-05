import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, type Db } from '../src/db.ts';
import { createRoom, getRoom, updateRoom } from '../src/rooms.ts';

let db: Db;
before(async () => {
  db = await createDb();
});
after(async () => {
  await db?.close();
});
beforeEach(async () => {
  await db.exec('TRUNCATE rooms RESTART IDENTITY');
});

describe('createRoom', () => {
  it('возвращает строку из базы с выданным id: 1, затем 2', async () => {
    const a = await createRoom(db, { name: 'Альфа', capacity: 4, equipment: ['tv'] });
    const b = await createRoom(db, { name: 'Бета', capacity: 8, equipment: ['projector'] });
    assert.deepEqual(a, { id: 1, name: 'Альфа', capacity: 4, equipment: ['tv'] });
    assert.deepEqual(b, { id: 2, name: 'Бета', capacity: 8, equipment: ['projector'] });
  });

  it('без equipment в базе оказывается пустой массив', async () => {
    const room = await createRoom(db, { name: 'Гамма', capacity: 12 });
    assert.deepEqual(room.equipment, []);
  });

  it('созданная комната читается через getRoom', async () => {
    const room = await createRoom(db, { name: 'Дельта', capacity: 8, equipment: ['whiteboard'] });
    assert.deepEqual(await getRoom(db, room.id), room);
  });
});

describe('updateRoom', () => {
  it('меняет только capacity — имя и оборудование остаются', async () => {
    await createRoom(db, { name: 'Альфа', capacity: 4, equipment: ['tv'] });
    assert.deepEqual(await updateRoom(db, 1, { capacity: 6 }), { id: 1, name: 'Альфа', capacity: 6, equipment: ['tv'] });
  });

  it('меняет name и equipment вместе и возвращает новые значения', async () => {
    await createRoom(db, { name: 'Альфа', capacity: 4, equipment: ['tv'] });
    const updated = await updateRoom(db, 1, { name: 'Омега', equipment: ['tv', 'projector'] });
    assert.deepEqual(updated, { id: 1, name: 'Омега', capacity: 4, equipment: ['tv', 'projector'] });
    assert.deepEqual(await getRoom(db, 1), updated);
  });

  it('пустой patch возвращает комнату без изменений, а не null', async () => {
    const room = await createRoom(db, { name: 'Альфа', capacity: 4 });
    assert.deepEqual(await updateRoom(db, room.id, {}), room);
  });

  it('несуществующий id — null, и новая строка не появляется', async () => {
    assert.equal(await updateRoom(db, 42, { capacity: 6 }), null);
    const { rows } = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM rooms');
    assert.equal(rows[0].n, 0);
  });

  it('обновляет только свою комнату', async () => {
    await createRoom(db, { name: 'Альфа', capacity: 4 });
    const beta = await createRoom(db, { name: 'Бета', capacity: 8, equipment: ['projector'] });
    await updateRoom(db, 1, { capacity: 10 });
    assert.deepEqual(await getRoom(db, beta.id), beta);
  });
});
