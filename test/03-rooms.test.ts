import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Api, assertError, assertValidation, startApp, uniq, walk } from './helpers.ts';

let api: Api;
let admin: string;
let user: string;
before(async () => {
  api = await startApp();
  admin = await api.adminToken();
  user = (await api.user('rooms')).token;
});
after(async () => {
  await api.close();
});

describe('создание комнаты', () => {
  it('admin: POST /rooms → 201 Room, equipment по умолчанию []', async () => {
    const name = `Альфа ${uniq()}`;
    const res = await api.post('/rooms', { name, capacity: 8 }, admin);
    assert.equal(res.statusCode, 201, res.body);
    const room = res.json();
    assert.equal(typeof room.id, 'number');
    assert.deepEqual({ ...room, id: 0 }, { id: 0, name, capacity: 8, equipment: [] });

    const withEq = await api.post('/rooms', { name: `Бета ${uniq()}`, capacity: 4, equipment: ['проектор', 'доска'] }, admin);
    assert.equal(withEq.statusCode, 201, withEq.body);
    assert.deepEqual(withEq.json().equipment, ['проектор', 'доска']);
  });

  it('без токена → 401, user → 403 (и с невалидным телом: роль раньше тела)', async () => {
    assertError(await api.post('/rooms', { name: `Гамма ${uniq()}`, capacity: 4 }), 401, 'UNAUTHORIZED');
    assertError(await api.post('/rooms', { capacity: 0 }), 401, 'UNAUTHORIZED');
    assertError(await api.post('/rooms', { name: `Гамма ${uniq()}`, capacity: 4 }, user), 403, 'FORBIDDEN');
    assertError(await api.post('/rooms', { capacity: 0 }, user), 403, 'FORBIDDEN');
  });

  it('невалидное тело и лишние поля → 400 с details', async () => {
    assertValidation(await api.post('/rooms', { capacity: 4 }, admin));
    assertValidation(await api.post('/rooms', { name: `Дельта ${uniq()}`, capacity: 0 }, admin));
    assertValidation(await api.post('/rooms', { name: `Дельта ${uniq()}`, capacity: 2.5 }, admin));
    assertValidation(await api.post('/rooms', { name: '', capacity: 4 }, admin));
    assertValidation(await api.post('/rooms', { name: `Дельта ${uniq()}`, capacity: 4, equipment: 'проектор' }, admin));
    assertValidation(await api.post('/rooms', { name: `Дельта ${uniq()}`, capacity: 4, floor: 3 }, admin));
  });

  it('занятое имя → 409 CONFLICT', async () => {
    const name = `Эпсилон ${uniq()}`;
    assert.equal((await api.post('/rooms', { name, capacity: 4 }, admin)).statusCode, 201);
    assertError(await api.post('/rooms', { name, capacity: 10 }, admin), 409, 'CONFLICT');
  });
});

describe('чтение комнат', () => {
  it('GET /rooms/:id → 200 Room для любого пользователя; нет такой → 404; не число → 400', async () => {
    const room = await api.room(admin, { capacity: 12 });
    const res = await api.get(`/rooms/${room.id}`, user);
    assert.equal(res.statusCode, 200, res.body);
    assert.deepEqual(res.json(), { id: room.id, name: room.name, capacity: 12, equipment: [] });
    assertError(await api.get('/rooms/999999', user), 404, 'NOT_FOUND');
    assertValidation(await api.get('/rooms/abc', user));
    assertError(await api.get(`/rooms/${room.id}`), 401, 'UNAUTHORIZED');
  });

  it('GET /rooms: конверт { items, nextCursor }, все комнаты по возрастанию id, страницы по limit', async () => {
    const created = [];
    for (let i = 0; i < 5; i++) created.push((await api.room(admin)).id);

    const first = await api.get('/rooms?limit=2', user);
    assert.equal(first.statusCode, 200, first.body);
    assert.equal(first.json().items.length, 2);
    assert.equal(typeof first.json().nextCursor, 'string');

    const { items, pages } = await walk(api, '/rooms?limit=2', user);
    const ids = items.map((r) => r.id);
    assert.deepEqual(ids, [...ids].sort((a, b) => a - b), 'порядок по id');
    assert.equal(new Set(ids).size, ids.length, 'без повторов между страницами');
    for (const id of created) assert.ok(ids.includes(id), `комната ${id} потерялась`);
    assert.ok(pages >= Math.ceil(ids.length / 2));
  });

  it('limit вне 1..100 или не число, испорченный курсор → 400', async () => {
    assertValidation(await api.get('/rooms?limit=0', user));
    assertValidation(await api.get('/rooms?limit=101', user));
    assertValidation(await api.get('/rooms?limit=abc', user));
    assertError(await api.get('/rooms?cursor=not-a-cursor', user), 400, 'VALIDATION');
    const wrongShape = Buffer.from(JSON.stringify({ hello: 'world' })).toString('base64url');
    assertError(await api.get(`/rooms?cursor=${wrongShape}`, user), 400, 'VALIDATION');
  });
});

describe('удаление комнаты', () => {
  it('user → 403; admin → 204 без тела, потом 404; брони комнаты удаляются вместе с ней', async () => {
    const room = await api.room(admin);
    const booking = await api.booking(user, room.id, '2031-03-01T10:00:00.000Z', '2031-03-01T11:00:00.000Z');
    assert.equal(booking.statusCode, 201, booking.body);

    assertError(await api.del(`/rooms/${room.id}`, user), 403, 'FORBIDDEN');
    const res = await api.del(`/rooms/${room.id}`, admin);
    assert.equal(res.statusCode, 204, res.body);
    assert.equal(res.body, '');
    assertError(await api.get(`/rooms/${room.id}`, user), 404, 'NOT_FOUND');
    assertError(await api.del(`/rooms/${room.id}`, admin), 404, 'NOT_FOUND');
    assertError(await api.get(`/bookings/${booking.json().id}`, user), 404, 'NOT_FOUND');
  });
});
