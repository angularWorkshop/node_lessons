import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, type Db } from '../src/db.ts';
import { createRoom, deleteRoom, getRoom, upsertRoom } from '../src/rooms.ts';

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

const count = async () => (await db.query<{ n: number }>('SELECT count(*)::int AS n FROM rooms')).rows[0].n;

describe('upsertRoom', () => {
  it('новое имя — вставка, created: true', async () => {
    const res = await upsertRoom(db, { name: 'Альфа', capacity: 4, equipment: ['tv'] });
    assert.deepEqual(res, { room: { id: 1, name: 'Альфа', capacity: 4, equipment: ['tv'] }, created: true });
  });

  it('существующее имя — замена capacity и equipment, тот же id, created: false', async () => {
    await upsertRoom(db, { name: 'Альфа', capacity: 4, equipment: ['tv'] });
    const res = await upsertRoom(db, { name: 'Альфа', capacity: 6, equipment: ['projector'] });
    assert.deepEqual(res, { room: { id: 1, name: 'Альфа', capacity: 6, equipment: ['projector'] }, created: false });
  });

  it('повтор не создаёт дубль: строка одна', async () => {
    await upsertRoom(db, { name: 'Альфа', capacity: 4 });
    await upsertRoom(db, { name: 'Альфа', capacity: 5 });
    await upsertRoom(db, { name: 'Альфа', capacity: 6 });
    assert.equal(await count(), 1);
    assert.equal((await getRoom(db, 1))?.capacity, 6);
  });

  it('без equipment — пустой массив, в том числе при замене', async () => {
    await upsertRoom(db, { name: 'Бета', capacity: 8, equipment: ['tv'] });
    const res = await upsertRoom(db, { name: 'Бета', capacity: 8 });
    assert.deepEqual(res.room.equipment, []);
  });
});

describe('deleteRoom', () => {
  it('возвращает удалённую комнату', async () => {
    const room = await createRoom(db, { name: 'Альфа', capacity: 4, equipment: ['tv'] });
    assert.deepEqual(await deleteRoom(db, room.id), room);
  });

  it('после удаления комнаты нет, остальные на месте', async () => {
    await createRoom(db, { name: 'Альфа', capacity: 4 });
    const beta = await createRoom(db, { name: 'Бета', capacity: 8 });
    await deleteRoom(db, 1);
    assert.equal(await getRoom(db, 1), null);
    assert.deepEqual(await getRoom(db, beta.id), beta);
    assert.equal(await count(), 1);
  });

  it('повторное удаление — null', async () => {
    await createRoom(db, { name: 'Альфа', capacity: 4 });
    assert.notEqual(await deleteRoom(db, 1), null);
    assert.equal(await deleteRoom(db, 1), null);
  });

  it('несуществующий id — null', async () => {
    assert.equal(await deleteRoom(db, 999), null);
  });
});
