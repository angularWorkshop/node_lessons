/**
 * Читает .env (или .env.example, если .env нет) и печатает разобранные пары.
 * Запуск: npm run dev
 */
import { readFile } from 'node:fs/promises';
import { parseEnv } from './env-file.ts';

const file = await readFile('.env', 'utf8')
  .then((text) => ({ name: '.env', text }))
  .catch(async () => ({ name: '.env.example', text: await readFile('.env.example', 'utf8') }));

console.log(`Разбираем ${file.name}:`);
console.log(parseEnv(file.text));
