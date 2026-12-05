/**
 * Демонстрация: «сердцебиение» печатает точку каждые 100 мс.
 * Пока считаются простые числа, точки должны продолжать идти.
 * Если они замирают — цикл событий заблокирован. Запуск: npm run dev
 */
import { countPrimes, sleep } from './async-tools.ts';

let beats = 0;
const heartbeat = setInterval(() => {
  beats++;
  process.stdout.write('.');
}, 100);

console.log('Считаем простые числа до 3 000 000, следите за точками…');
const started = Date.now();
const count = await countPrimes(3_000_000);
console.log(`\nПростых чисел: ${count}, заняло ${Date.now() - started} мс, ударов сердца: ${beats}`);

await sleep(300);
clearInterval(heartbeat);
console.log('\nГотово. Если ударов было ~0 при долгом подсчёте — цикл был заблокирован.');
