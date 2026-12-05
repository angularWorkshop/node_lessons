import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Api, assertValidation, at, startApp, walk } from './helpers.ts';

let api: Api;
let admin: string;
let user: { token: string; id: number };
before(async () => {
  api = await startApp();
  admin = await api.adminToken();
  user = await api.user('pager');
});
after(async () => {
  await api.close();
});

const byTimeThenId = (a: any, b: any) => (a.startsAt < b.startsAt ? -1 : a.startsAt > b.startsAt ? 1 : a.id - b.id);

describe('GET /bookings: keyset-пагинация', () => {
  it('конверт { items, nextCursor }; страницы по limit, порядок (startsAt, id), без повторов и пропусков', async () => {
    const room = await api.room(admin);
    const created: number[] = [];
    for (const hour of [15, 9, 13, 11, 17, 10, 14]) {
      const res = await api.booking(user.token, room.id, at(10, hour), at(10, hour + 0.5));
      assert.equal(res.statusCode, 201, res.body);
      created.push(res.json().id);
    }
    const first = await api.get(`/bookings?roomId=${room.id}&limit=3`, user.token);
    assert.equal(first.statusCode, 200, first.body);
    assert.deepEqual(Object.keys(first.json()).sort(), ['items', 'nextCursor']);
    assert.equal(first.json().items.length, 3);

    const { items, pages } = await walk(api, `/bookings?roomId=${room.id}&limit=3`, user.token);
    assert.ok(pages === 3 || pages === 4, `страниц: ${pages}`);
    assert.deepEqual(items.map((b) => b.id).sort((a, b) => a - b), [...created].sort((a, b) => a - b));
    assert.deepEqual(items, [...items].sort(byTimeThenId));
  });

  it('одинаковое startsAt в разных комнатах: порядок по id, курсор не теряет «соседей»', async () => {
    const rooms = [await api.room(admin), await api.room(admin), await api.room(admin)];
    const ids = [];
    for (const room of rooms) ids.push((await api.booking(user.token, room.id, at(11, 10), at(11, 11))).json().id);
    const { items } = await walk(api, `/bookings?from=${at(11, 0)}&to=${at(12, 0)}&limit=1`, user.token);
    assert.deepEqual(items.map((b) => b.id), ids);
  });

  it('вставка «до курсора» между запросами не сдвигает следующую страницу (это не OFFSET)', async () => {
    const room = await api.room(admin);
    for (const hour of [10, 11, 12, 13]) await api.booking(user.token, room.id, at(12, hour), at(12, hour + 1));
    const page1 = (await api.get(`/bookings?roomId=${room.id}&limit=2`, user.token)).json();
    assert.deepEqual(page1.items.map((b: any) => b.startsAt), [at(12, 10), at(12, 11)]);
    assert.equal((await api.booking(user.token, room.id, at(12, 8), at(12, 9))).statusCode, 201);
    const page2 = (await api.get(`/bookings?roomId=${room.id}&limit=2&cursor=${encodeURIComponent(page1.nextCursor)}`, user.token)).json();
    assert.deepEqual(page2.items.map((b: any) => b.startsAt), [at(12, 12), at(12, 13)]);
  });

  it('фильтры from/to: бронь попадает, если пересекается с окном', async () => {
    const room = await api.room(admin);
    const mk = async (from: number, to: number) => (await api.booking(user.token, room.id, at(13, from), at(13, to))).json().id;
    const early = await mk(8, 9);
    const crossesStart = await mk(9.5, 10.5);
    const inside = await mk(11, 12);
    const crossesEnd = await mk(13.5, 14.5);
    const late = await mk(15, 16);
    const { items } = await walk(api, `/bookings?roomId=${room.id}&from=${at(13, 10)}&to=${at(13, 14)}`, user.token);
    const ids = items.map((b) => b.id);
    assert.deepEqual(ids, [crossesStart, inside, crossesEnd]);
    assert.ok(!ids.includes(early) && !ids.includes(late));
  });

  it('плохие параметры → 400: limit, roomId, from, курсор', async () => {
    assertValidation(await api.get('/bookings?limit=0', user.token));
    assertValidation(await api.get('/bookings?limit=1000', user.token));
    assertValidation(await api.get('/bookings?roomId=abc', user.token));
    assertValidation(await api.get('/bookings?from=yesterday', user.token));
    const bad = await api.get('/bookings?cursor=definitely-not-a-cursor', user.token);
    assert.equal(bad.statusCode, 400, bad.body);
    assert.equal(bad.json().error.code, 'VALIDATION');
  });
});
