import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { analyzeLog, extractErrors, parseLine } from '../src/log-stats.ts';

let dir: string;

before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'edutec-logs-'));
});

after(async () => {
  await rm(dir, { recursive: true, force: true });
});

const SAMPLE = [
  '2026-12-01T10:00:00.000Z GET /rooms 200 512',
  '2026-12-01T10:00:01.000Z GET /rooms/1 404 20',
  '2026-12-01T10:00:02.000Z POST /bookings 201 128',
  '',
  'это не строка лога',
  '2026-12-01T10:00:03.000Z GET /rooms 500 0',
  '2026-12-01T10:00:04.000Z GET /rooms 200 abc',
  '2026-12-01T10:00:05.000Z GET /health 200 2',
  '2026-12-01T10:00:06.000Z DELETE /bookings 503 0',
  '2026-12-01T10:00:07.000Z GET /bookings 302 0',
].join('\n');

describe('parseLine', () => {
  it('разбирает корректную строку', () => {
    assert.deepEqual(parseLine('2026-12-01T10:00:00.000Z GET /rooms 200 512'), {
      time: '2026-12-01T10:00:00.000Z',
      method: 'GET',
      path: '/rooms',
      status: 200,
      bytes: 512,
    });
  });

  it('возвращает null для битых строк', () => {
    assert.equal(parseLine('мусор'), null);
    assert.equal(parseLine('2026-12-01T10:00:00.000Z GET /rooms 200 abc'), null);
    assert.equal(parseLine('2026-12-01T10:00:00.000Z GET /rooms 2000 1'), null);
  });
});

describe('analyzeLog', () => {
  it('считает статистику по небольшому файлу', async () => {
    const file = join(dir, 'sample.log');
    await writeFile(file, SAMPLE);
    assert.deepEqual(await analyzeLog(file), {
      total: 7,
      malformed: 2,
      bytes: 512 + 20 + 128 + 0 + 2 + 0 + 0,
      byStatus: { '2xx': 3, '3xx': 1, '4xx': 1, '5xx': 2 },
      topPaths: [
        { path: '/bookings', count: 3 },
        { path: '/rooms', count: 2 },
        { path: '/health', count: 1 },
      ],
    });
  });

  it('справляется с большим файлом (100 000 строк)', async () => {
    const file = join(dir, 'big.log');
    const lines: string[] = [];
    for (let i = 0; i < 100_000; i++) {
      lines.push(`2026-12-01T10:00:00.000Z GET /rooms/${i % 7} ${i % 10 === 0 ? 500 : 200} 10`);
    }
    await writeFile(file, lines.join('\r\n') + '\r\n');
    const stats = await analyzeLog(file);
    assert.equal(stats.total, 100_000);
    assert.equal(stats.malformed, 0);
    assert.equal(stats.bytes, 1_000_000);
    assert.deepEqual(stats.byStatus, { '2xx': 90_000, '3xx': 0, '4xx': 0, '5xx': 10_000 });
    assert.deepEqual(stats.topPaths, [
      { path: '/rooms/0', count: 14_286 },
      { path: '/rooms/1', count: 14_286 },
      { path: '/rooms/2', count: 14_286 },
    ]);
  });

  it('отклоняется с ENOENT, если файла нет', async () => {
    await assert.rejects(analyzeLog(join(dir, 'nope.log')), { code: 'ENOENT' });
  });
});

describe('extractErrors', () => {
  it('записывает в dest только строки с 5xx и возвращает их число', async () => {
    const src = join(dir, 'src.log');
    const dest = join(dir, 'errors.log');
    await writeFile(src, SAMPLE);
    const count = await extractErrors(src, dest);
    assert.equal(count, 2);
    assert.equal(
      await readFile(dest, 'utf8'),
      '2026-12-01T10:00:03.000Z GET /rooms 500 0\n2026-12-01T10:00:06.000Z DELETE /bookings 503 0\n',
    );
  });

  it('отклоняется с ENOENT, если исходного файла нет', async () => {
    await assert.rejects(extractErrors(join(dir, 'missing.log'), join(dir, 'out.log')), { code: 'ENOENT' });
  });
});
