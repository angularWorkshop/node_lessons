import { setImmediate as yieldToLoop } from 'node:timers/promises';

/** Ждёт ms миллисекунд, не занимая поток: цикл событий в это время свободен. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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
 * Работа режется на куски по PRIME_CHUNK чисел; между кусками отдаём управление
 * циклу событий через setImmediate — сервер в это время продолжает отвечать.
 */
export async function countPrimes(limit: number): Promise<number> {
  let count = 0;
  for (let start = 2; start <= limit; start += PRIME_CHUNK) {
    const end = Math.min(start + PRIME_CHUNK - 1, limit);
    for (let n = start; n <= end; n++) {
      if (isPrime(n)) count++;
    }
    await yieldToLoop();
  }
  return count;
}

/**
 * Загружает все id параллельно и возвращает результаты в том же порядке, что и ids.
 * Если хоть одна загрузка упала — промис отклоняется этой ошибкой.
 */
export function fetchAll<T>(ids: string[], fetchOne: (id: string) => Promise<T>): Promise<T[]> {
  return Promise.all(ids.map((id) => fetchOne(id)));
}

export class TimeoutError extends Error {
  constructor(ms: number) {
    super(`Operation timed out after ${ms} ms`);
    this.name = 'TimeoutError';
  }
}

/**
 * Возвращает результат promise, если он успел за ms, иначе отклоняется TimeoutError.
 * Таймер обязательно снимается — иначе он держит процесс живым до срабатывания.
 */
export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TimeoutError(ms)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
