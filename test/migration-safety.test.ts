import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { migrate, MigrationError } from '../src/migrate.ts';

const fixture = (name: string) => fileURLToPath(new URL(`./fixtures/${name}/`, import.meta.url));

// Каждому тесту — пустая база без таблиц.
let db: PGlite;
beforeEach(async () => {
  db = new PGlite();
  await db.waitReady;
});
afterEach(async () => {
  await db.close();
});

const tableExists = async (name: string) =>
  (await db.query<{ t: string | null }>('SELECT to_regclass($1)::text AS t', [name])).rows[0]!.t !== null;
const journal = async () =>
  (await db.query<{ name: string }>('SELECT name FROM schema_migrations ORDER BY name')).rows.map((r) => r.name);

async function expectMigrationError(promise: Promise<unknown>, file: string): Promise<MigrationError> {
  const err = await promise.then(
    () => assert.fail('migrate должен был упасть'),
    (e: unknown) => e,
  );
  assert.ok(err instanceof MigrationError, `ожидалась MigrationError, а пришла ${String(err)}`);
  assert.equal(err.file, file);
  assert.ok(err.message.includes(file), 'имя файла должно быть в сообщении');
  return err;
}

describe('сломанная миграция', () => {
  it('migrate бросает MigrationError с именем файла и исходной ошибкой в cause', async () => {
    const err = await expectMigrationError(migrate(db, fixture('broken')), '002_b.sql');
    assert.equal((err.cause as { code?: string } | undefined)?.code, '42P01', 'в cause — ошибка Postgres');
  });

  it('предыдущие файлы остаются, сломанный откатывается целиком, следующие не применяются', async () => {
    await migrate(db, fixture('broken')).catch(() => {});
    assert.deepEqual(await journal(), ['001_a.sql']);
    assert.equal(await tableExists('a'), true);
    assert.equal(await tableExists('b'), false, 'CREATE TABLE b из сломанного файла должен откатиться');
    assert.equal(await tableExists('c'), false);
  });

  it('после исправления файла повторный запуск применяет оставшиеся', async () => {
    await migrate(db, fixture('broken')).catch(() => {});
    assert.deepEqual(await migrate(db, fixture('fixed')), ['002_b.sql', '003_c.sql']);
    assert.deepEqual(await journal(), ['001_a.sql', '002_b.sql', '003_c.sql']);
  });

  it('сбой записи в журнал откатывает и сам файл (файл и запись — одна транзакция)', async () => {
    // Подкладываем журнал, который откажется записать 002_crash.sql, — как будто процесс
    // упал ровно между выполнением файла и записью о нём.
    await db.exec(`
      CREATE TABLE schema_migrations (
        name       text PRIMARY KEY CHECK (name <> '002_crash.sql'),
        checksum   text NOT NULL,
        applied_at timestamptz NOT NULL DEFAULT now()
      );
    `);
    await expectMigrationError(migrate(db, fixture('crash')), '002_crash.sql');
    assert.equal(await tableExists('crash_b'), false, 'таблица из файла без записи в журнале должна откатиться');
    assert.deepEqual(await journal(), ['001_a.sql']);
  });
});

describe('контрольные суммы', () => {
  it('в schema_migrations для каждого файла хранится checksum (sha256, hex)', async () => {
    await migrate(db, fixture('fixed'));
    const { rows } = await db.query<{ checksum: string }>('SELECT checksum FROM schema_migrations');
    assert.equal(rows.length, 3);
    for (const { checksum } of rows) assert.match(checksum, /^[0-9a-f]{64}$/);
    assert.equal(new Set(rows.map((r) => r.checksum)).size, 3, 'у разных файлов — разные суммы');
  });

  it('изменённая уже применённая миграция — MigrationError, новые файлы не применяются', async () => {
    await migrate(db, fixture('fixed'));
    await expectMigrationError(migrate(db, fixture('edited')), '001_a.sql');
    assert.equal(await tableExists('d'), false, '004_d.sql не должен примениться');
    assert.deepEqual(await journal(), ['001_a.sql', '002_b.sql', '003_c.sql']);
  });

  it('повторный запуск на тех же файлах — [] и без ошибок', async () => {
    await migrate(db, fixture('fixed'));
    assert.deepEqual(await migrate(db, fixture('fixed')), []);
  });
});
