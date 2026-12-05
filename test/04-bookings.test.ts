import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Api, assertError, assertValidation, at, startApp } from './helpers.ts';

let api: Api;
let admin: string;
let anna: { token: string; id: number };
let boris: { token: string; id: number };
before(async () => {
  api = await startApp();
  admin = await api.adminToken();
  anna = await api.user('anna');
  boris = await api.user('boris');
});
after(async () => {
  await api.close();
});

describe('создание брони', () => {
  it('POST /bookings → 201 Booking: userId из токена, даты в toISOString()', async () => {
    const room = await api.room(admin);
    const res = await api.post('/bookings', { roomId: room.id, title: 'Планёрка', startsAt: '2031-01-01T13:00:00+03:00', endsAt: at(1, 11) }, anna.token);
    assert.equal(res.statusCode, 201, res.body);
    const booking = res.json();
    assert.equal(typeof booking.id, 'number');
    assert.deepEqual(
      { ...booking, id: 0 },
      { id: 0, roomId: room.id, userId: anna.id, title: 'Планёрка', startsAt: at(1, 10), endsAt: at(1, 11) },
    );

    const read = await api.get(`/bookings/${booking.id}`, boris.token);
    assert.equal(read.statusCode, 200, read.body);
    assert.deepEqual(read.json(), booking);
  });

  it('без токена → 401', async () => {
    const room = await api.room(admin);
    assertError(await api.booking('', room.id, at(2, 10), at(2, 11)), 401, 'UNAUTHORIZED');
  });

  it('невалидное тело → 400 с details: нет полей, не дата, endsAt <= startsAt, лишнее поле', async () => {
    const room = await api.room(admin);
    assertValidation(await api.post('/bookings', { roomId: room.id, title: 'X', startsAt: at(3, 10) }, anna.token));
    assertValidation(await api.post('/bookings', { roomId: room.id, title: 'X', startsAt: 'завтра', endsAt: at(3, 11) }, anna.token));
    assertValidation(await api.post('/bookings', { roomId: 'one', title: 'X', startsAt: at(3, 10), endsAt: at(3, 11) }, anna.token));
    assertValidation(await api.post('/bookings', { roomId: room.id, title: '', startsAt: at(3, 10), endsAt: at(3, 11) }, anna.token));
    assertValidation(await api.booking(anna.token, room.id, at(3, 11), at(3, 10)));
    assertValidation(await api.booking(anna.token, room.id, at(3, 10), at(3, 10)));
    assertValidation(await api.post('/bookings', { roomId: room.id, title: 'X', startsAt: at(3, 10), endsAt: at(3, 11), userId: 1 }, anna.token));
  });

  it('несуществующая комната → 404 NOT_FOUND', async () => {
    assertError(await api.booking(anna.token, 999999, at(4, 10), at(4, 11)), 404, 'NOT_FOUND');
  });
});

describe('пересечения', () => {
  it('пересечение и вложение в той же комнате → 409 CONFLICT, даже у другого пользователя', async () => {
    const room = await api.room(admin);
    assert.equal((await api.booking(anna.token, room.id, at(5, 10), at(5, 12))).statusCode, 201);
    assertError(await api.booking(boris.token, room.id, at(5, 11), at(5, 13)), 409, 'CONFLICT');
    assertError(await api.booking(boris.token, room.id, at(5, 9), at(5, 10.5)), 409, 'CONFLICT');
    assertError(await api.booking(anna.token, room.id, at(5, 10.25), at(5, 10.75)), 409, 'CONFLICT');
    assertError(await api.booking(anna.token, room.id, at(5, 8), at(5, 14)), 409, 'CONFLICT');
  });

  it('соседние интервалы [10,11) и [11,12) не пересекаются; то же время в другой комнате — можно', async () => {
    const room = await api.room(admin);
    const other = await api.room(admin);
    assert.equal((await api.booking(anna.token, room.id, at(6, 10), at(6, 11))).statusCode, 201);
    assert.equal((await api.booking(boris.token, room.id, at(6, 11), at(6, 12))).statusCode, 201);
    assert.equal((await api.booking(boris.token, room.id, at(6, 9), at(6, 10))).statusCode, 201);
    assert.equal((await api.booking(boris.token, other.id, at(6, 10), at(6, 11))).statusCode, 201);
  });

  it('две пересекающиеся брони одновременно → ровно один 201 и один 409', async () => {
    const room = await api.room(admin);
    const results = await Promise.all([
      api.booking(anna.token, room.id, at(7, 10), at(7, 12)),
      api.booking(boris.token, room.id, at(7, 11), at(7, 13)),
      api.booking(boris.token, room.id, at(7, 10.5), at(7, 11.5)),
    ]);
    const codes = results.map((r) => r.statusCode).sort();
    assert.deepEqual(codes, [201, 409, 409], results.map((r) => r.body).join('\n'));
    const list = await api.get(`/bookings?roomId=${room.id}`, anna.token);
    assert.equal(list.json().items.length, 1);
  });
});

describe('чтение и отмена', () => {
  it('GET /bookings/:id: нет такой → 404, не число → 400', async () => {
    assertError(await api.get('/bookings/999999', anna.token), 404, 'NOT_FOUND');
    assertValidation(await api.get('/bookings/abc', anna.token));
  });

  it('чужую бронь отменить нельзя → 403; автор → 204, повтор → 404', async () => {
    const room = await api.room(admin);
    const { id } = (await api.booking(anna.token, room.id, at(8, 10), at(8, 11))).json();
    assertError(await api.del(`/bookings/${id}`, boris.token), 403, 'FORBIDDEN');
    const res = await api.del(`/bookings/${id}`, anna.token);
    assert.equal(res.statusCode, 204, res.body);
    assert.equal(res.body, '');
    assertError(await api.get(`/bookings/${id}`, anna.token), 404, 'NOT_FOUND');
    assertError(await api.del(`/bookings/${id}`, anna.token), 404, 'NOT_FOUND');
  });

  it('admin отменяет чужую бронь → 204; время снова свободно', async () => {
    const room = await api.room(admin);
    const { id } = (await api.booking(anna.token, room.id, at(9, 10), at(9, 11))).json();
    assert.equal((await api.del(`/bookings/${id}`, admin)).statusCode, 204);
    assert.equal((await api.booking(boris.token, room.id, at(9, 10), at(9, 11))).statusCode, 201);
  });
});
