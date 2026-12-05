/**
 * Точка входа: читает .env (если есть), накладывает поверх process.env и печатает итоговый конфиг.
 * Запуск: npm run dev. Попробуйте: PORT=abc npm run dev — процесс должен упасть с понятной ошибкой.
 */
import { readFile } from 'node:fs/promises';
import { ConfigError, loadConfig } from './config.ts';
import { parseEnv } from './env-file.ts';

async function readEnvFile(path: string): Promise<Record<string, string>> {
  try {
    return parseEnv(await readFile(path, 'utf8'));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return {};
    throw err;
  }
}

try {
  const fromFile = await readEnvFile('.env');
  // Переменные из настоящего окружения важнее файла: так работают все популярные загрузчики.
  const config = loadConfig({ ...fromFile, ...process.env });
  console.log('Конфиг загружен:', config);
} catch (err) {
  if (err instanceof ConfigError) {
    console.error(err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
