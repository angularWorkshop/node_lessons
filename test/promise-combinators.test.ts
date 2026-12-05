import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fetchAll, sleep, TimeoutError, withTimeout } from '../src/async-tools.ts';

describe('fetchAll', () => {
  it('запускает все загрузки одновременно', async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    const fetchOne = async (id: string) => {
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await sleep(30);
      inFlight--;
      return id.toUpperCase();
    };
    await fetchAll(['a', 'b', 'c', 'd', 'e'], fetchOne);
    assert.equal(maxInFlight, 5, `одновременно выполнялось ${maxInFlight} загрузок из 5`);
  });

  it('сохраняет порядок результатов, даже если ответы приходят вразнобой', async () => {
    const delays: Record<string, number> = { a: 60, b: 10, c: 35 };
    const result = await fetchAll(['a', 'b', 'c'], async (id) => {
      await sleep(delays[id]!);
      return `room-${id}`;
    });
    assert.deepEqual(result, ['room-a', 'room-b', 'room-c']);
  });

  it('отклоняется, если одна из загрузок упала', async () => {
    await assert.rejects(
      fetchAll(['ok', 'bad'], async (id) => {
        if (id === 'bad') throw new Error('boom');
        return id;
      }),
      /boom/,
    );
  });
});

describe('withTimeout', () => {
  it('возвращает значение, если промис успел', async () => {
    assert.equal(await withTimeout(sleep(10).then(() => 42), 500), 42);
  });

  it('отклоняется TimeoutError, если промис не успел', async () => {
    await assert.rejects(withTimeout(sleep(300), 50), (err: unknown) => {
      assert.ok(err instanceof TimeoutError, 'ожидалась ошибка класса TimeoutError');
      assert.equal(err.name, 'TimeoutError');
      return true;
    });
  });

  it('пробрасывает собственную ошибку промиса', async () => {
    await assert.rejects(withTimeout(Promise.reject(new Error('db down')), 500), /db down/);
  });

  it('снимает таймер, когда промис завершился', async () => {
    const timersBefore = process.getActiveResourcesInfo().filter((r) => r === 'Timeout').length;
    await withTimeout(Promise.resolve('fast'), 10_000);
    const timersAfter = process.getActiveResourcesInfo().filter((r) => r === 'Timeout').length;
    assert.equal(timersAfter, timersBefore, 'после завершения остался висеть таймер на 10 секунд');
  });
});
