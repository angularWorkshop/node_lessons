/**
 * Демо: генерирует большой access.log (если его нет), считает статистику и вытаскивает 5xx в errors.log.
 * Запуск: npm run dev. Смотрите на память: при потоковой обработке она почти не растёт.
 */
import { createWriteStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { once } from 'node:events';
import { analyzeLog, extractErrors } from './log-stats.ts';

const FILE = 'access.log';
const LINES = 200_000;
const paths = ['/rooms', '/rooms/1', '/rooms/2', '/bookings', '/health', '/login'];
const statuses = [200, 200, 200, 201, 204, 301, 400, 404, 500, 503];

async function generate(): Promise<void> {
  const out = createWriteStream(FILE);
  for (let i = 0; i < LINES; i++) {
    const line = `2026-12-01T10:00:${String(i % 60).padStart(2, '0')}.000Z GET ${paths[i % paths.length]} ${statuses[i % statuses.length]} ${(i * 37) % 5000}\n`;
    // write() вернул false — внутренний буфер полон, ждём 'drain' (это и есть backpressure).
    if (!out.write(line)) await once(out, 'drain');
  }
  out.end();
  await once(out, 'finish');
}

const exists = await stat(FILE).then(() => true, () => false);
if (!exists) {
  console.log(`Генерируем ${FILE} на ${LINES} строк…`);
  await generate();
}
console.log(`Размер файла: ${((await stat(FILE)).size / 1024 / 1024).toFixed(1)} МБ`);

const before = process.memoryUsage().heapUsed;
const started = Date.now();
const stats = await analyzeLog(FILE);
console.log(stats);
console.log(`analyzeLog: ${Date.now() - started} мс, прирост heap ≈ ${((process.memoryUsage().heapUsed - before) / 1024 / 1024).toFixed(1)} МБ`);

const errors = await extractErrors(FILE, 'errors.log');
console.log(`В errors.log записано строк с 5xx: ${errors}`);
