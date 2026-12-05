/**
 * Упражнение S1.T1 — «Не блокируй цикл событий».
 * Обе функции ниже работают, но блокируют поток. Условие — в README.md, проверка — `npm test`.
 */

/**
 * Ждёт ms миллисекунд.
 * TODO: функция «ждёт», крутя пустой цикл, — весь процесс в это время мёртв.
 * Перепишите так, чтобы ожидание не занимало поток.
 */
export function sleep(ms: number): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    // ждём…
  }
  return Promise.resolve();
}

function isPrime(n: number): boolean {
  if (n < 2) return false;
  if (n % 2 === 0) return n === 2;
  for (let d = 3; d * d <= n; d += 2) {
    if (n % d === 0) return false;
  }
  return true;
}

export const PRIME_CHUNK = 10_000;

/**
 * Считает простые числа от 2 до limit включительно.
 * TODO: слово async не делает код асинхронным — весь подсчёт идёт одним куском и блокирует цикл.
 * Разбейте работу на куски не больше PRIME_CHUNK чисел и между кусками отдавайте управление
 * циклу событий (подсказка: setImmediate из 'node:timers/promises').
 */
export async function countPrimes(limit: number): Promise<number> {
  let count = 0;
  for (let n = 2; n <= limit; n++) {
    if (isPrime(n)) count++;
  }
  return count;
}
