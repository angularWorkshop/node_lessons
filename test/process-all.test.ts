import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { processAll } from '../src/process-all.ts';

describe('processAll', () => {
  it('дожидается всех элементов', async () => {
    const done: number[] = [];
    const result = await processAll([30, 10, 20], async (ms) => {
      await new Promise((r) => setTimeout(r, ms));
      done.push(ms);
      return ms * 2;
    });
    assert.equal(done.length, 3, 'processAll вернулся раньше, чем закончилась обработка');
    assert.deepEqual(result.ok, [60, 20, 40]);
    assert.deepEqual(result.failed, []);
  });

  it('собирает ошибки в failed и не теряет успешные результаты', async () => {
    const result = await processAll(['a', 'bad', 'c', 'worse'], async (id) => {
      await new Promise((r) => setTimeout(r, 5));
      if (id.length > 1 && id !== 'c') throw new Error(`cannot process ${id}`);
      return id.toUpperCase();
    });
    assert.deepEqual(result.ok, ['A', 'C']);
    assert.deepEqual(
      result.failed.map((f) => [f.item, (f.error as Error).message]),
      [
        ['bad', 'cannot process bad'],
        ['worse', 'cannot process worse'],
      ],
    );
  });

  it('синхронный throw внутри async-воркера тоже попадает в failed', async () => {
    const result = await processAll([1, 2], async (n) => {
      if (n === 2) throw new TypeError('sync boom');
      return n;
    });
    assert.deepEqual(result.ok, [1]);
    assert.equal(result.failed.length, 1);
    assert.ok(result.failed[0]!.error instanceof TypeError);
  });

  it('пустой список — пустой результат, воркер не вызывается', async () => {
    let calls = 0;
    const result = await processAll([], async () => {
      calls++;
    });
    assert.deepEqual(result, { ok: [], failed: [] });
    assert.equal(calls, 0);
  });
});
