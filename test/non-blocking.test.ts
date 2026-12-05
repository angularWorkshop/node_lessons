import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as nextTick } from 'node:timers/promises';
import { countPrimes, sleep } from '../src/async-tools.ts';

/**
 * Сколько раз цикл событий успел «провернуться», пока выполнялась fn.
 * Если fn блокирует поток, счётчик почти не растёт (0–1).
 */
async function ticksDuring(fn: () => Promise<unknown>): Promise<number> {
  let ticks = 0;
  let running = true;
  const spinner = (async () => {
    while (running) {
      await nextTick();
      ticks++;
    }
  })();
  await fn();
  running = false;
  await spinner;
  return ticks;
}

describe('sleep', () => {
  it('ждёт не меньше указанного времени', async () => {
    const start = performance.now();
    await sleep(120);
    assert.ok(performance.now() - start >= 115, 'sleep(120) вернулся слишком рано');
  });

  it('не блокирует цикл событий', async () => {
    const ticks = await ticksDuring(() => sleep(150));
    assert.ok(ticks >= 5, `за время sleep цикл провернулся ${ticks} раз — поток заблокирован`);
  });
});

describe('countPrimes', () => {
  it('считает правильно на маленьких числах', async () => {
    assert.equal(await countPrimes(1), 0);
    assert.equal(await countPrimes(2), 1);
    assert.equal(await countPrimes(10), 4);
    assert.equal(await countPrimes(100), 25);
  });

  it('считает правильно на границах кусков', async () => {
    assert.equal(await countPrimes(10_000), 1229);
    assert.equal(await countPrimes(10_001), 1229);
    assert.equal(await countPrimes(100_000), 9592);
  });

  it('отдаёт управление циклу событий во время долгого подсчёта', async () => {
    let result = 0;
    const ticks = await ticksDuring(async () => {
      result = await countPrimes(200_000);
    });
    assert.equal(result, 17984);
    assert.ok(ticks >= 10, `за подсчёт до 200 000 цикл провернулся ${ticks} раз — нужно ≥ 10`);
  });
});
