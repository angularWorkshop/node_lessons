import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { at, startApp } from './helpers.ts';

let dataDir: string;
before(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'edutec-s9-'));
});
after(async () => {
  await rm(dataDir, { recursive: true, force: true });
});

describe('база на диске (dataDir)', () => {
  it('данные, пользователи и админ переживают перезапуск; миграции и сид админа не ломают второй старт', async () => {
    const first = await startApp({ dataDir });
    const admin = await first.adminToken();
    const room = await first.room(admin);
    const user = await first.user('persist');
    const booking = await first.booking(user.token, room.id, at(20, 10), at(20, 11));
    assert.equal(booking.statusCode, 201, booking.body);
    await first.close();

    const second = await startApp({ dataDir });
    try {
      const admin2 = await second.adminToken();
      const me = await second.get('/auth/me', admin2);
      assert.equal(me.json().role, 'admin');
      const read = await second.get(`/rooms/${room.id}`, admin2);
      assert.equal(read.statusCode, 200, read.body);
      assert.equal(read.json().name, room.name);
      const again = await second.get(`/bookings/${booking.json().id}`, admin2);
      assert.equal(again.statusCode, 200, again.body);
      // Пароль пользователя тоже сохранился: он входит в новом процессе.
      await second.login(user.email, 'password-123');
      // Пересечение со старой бронью ловится и после перезапуска.
      const clash = await second.booking(admin2, room.id, at(20, 10.5), at(20, 11.5));
      assert.equal(clash.statusCode, 409, clash.body);
      // Админ один: повторный сид не создал второго (email уникален — регистрация админского email → 409).
      const dup = await second.post('/auth/register', { email: 'admin@example.com', password: 'password-123' });
      assert.equal(dup.statusCode, 409, dup.body);
    } finally {
      await second.close();
    }
  });
});
