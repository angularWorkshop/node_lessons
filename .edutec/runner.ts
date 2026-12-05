/**
 * Раннер проверки edutec. Запуск: `npm test` (= node --import tsx .edutec/runner.ts).
 *
 * 1. Пишет маркер .edutec-ready (WebContainer запущен, терминал живой).
 * 2. Гоняет все test/*.test.ts через программный API node:test, печатает обычный отчёт.
 * 3. Пишет .edutec-result.json: { exerciseId, passed, flag, tests }.
 *    flag = sha256(exerciseId + отсортированные имена пройденных тестов + соль) — только если
 *    упали 0 тестов. fe читает файл через vm.getFsSnapshot() и шлёт флаг на бэк для сверки.
 *
 * Файл не трогайте: если изменить тесты или раннер, флаг не совпадёт с эталоном.
 */
import { createHash } from 'node:crypto';
import { readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { run } from 'node:test';
import { spec } from 'node:test/reporters';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const RESULT_FILE = join(ROOT, '.edutec-result.json');
const READY_FILE = join(ROOT, '.edutec-ready');

interface TestEventData {
  name: string;
  nesting: number;
  file?: string;
  details?: { type?: string };
}

export function computeFlag(exerciseId: string, passedTests: string[], salt: string): string {
  const names = [...passedTests].sort();
  return createHash('sha256')
    .update([exerciseId, ...names, salt].join('\n'))
    .digest('hex');
}

async function findTestFiles(): Promise<string[]> {
  const dir = join(ROOT, 'test');
  const entries = await readdir(dir, { recursive: true });
  return entries
    .filter((f) => f.endsWith('.test.ts'))
    .map((f) => join(dir, f))
    .sort();
}

async function main(): Promise<void> {
  const config = JSON.parse(await readFile(join(ROOT, '.edutec', 'exercise.json'), 'utf8')) as {
    exerciseId: string;
  };
  const salt = (await readFile(join(ROOT, '.edutec', 'salt'), 'utf8')).trim();

  await writeFile(READY_FILE, new Date().toISOString() + '\n');
  await rm(RESULT_FILE, { force: true });

  const files = await findTestFiles();
  const passed: string[] = [];
  const failed: string[] = [];
  // Стек имён describe/it по файлу — чтобы имя теста было полным путём «файл > describe > it».
  const stacks = new Map<string, string[]>();

  const fullName = (data: TestEventData): string => {
    const file = data.file ? relative(ROOT, data.file).replace(/\\/g, '/') : '?';
    const stack = stacks.get(file) ?? [];
    return [file, ...stack.slice(0, data.nesting), data.name].join(' > ');
  };

  const stream = run({ files, concurrency: 1, timeout: 60_000 });

  stream.on('test:start', (data: TestEventData) => {
    const file = data.file ? relative(ROOT, data.file).replace(/\\/g, '/') : '?';
    const stack = stacks.get(file) ?? [];
    stack.length = data.nesting;
    stack[data.nesting] = data.name;
    stacks.set(file, stack);
  });
  stream.on('test:pass', (data: TestEventData) => {
    if (data.details?.type === 'suite') return;
    passed.push(fullName(data));
  });
  stream.on('test:fail', (data: TestEventData) => {
    if (data.details?.type === 'suite') return;
    failed.push(fullName(data));
  });

  // Обычный человекочитаемый отчёт в терминал.
  await new Promise<void>((resolve, reject) => {
    const out = stream.compose(spec);
    out.on('data', (chunk) => process.stdout.write(chunk));
    out.on('end', resolve);
    out.on('error', reject);
  });

  const ok = failed.length === 0 && passed.length > 0;
  const result = {
    exerciseId: config.exerciseId,
    passed: ok,
    flag: ok ? computeFlag(config.exerciseId, passed, salt) : null,
    tests: { passed: passed.length, failed: failed.length },
  };
  await writeFile(RESULT_FILE, JSON.stringify(result, null, 2) + '\n');

  console.log(
    ok
      ? `\n✔ Все тесты пройдены (${passed.length}). Результат записан в .edutec-result.json — платформа засчитает упражнение.`
      : `\n✘ Не пройдено: ${failed.length} из ${passed.length + failed.length}. Исправьте код и запустите npm test ещё раз.`,
  );
  if (process.env.EDUTEC_DEBUG) console.log(JSON.stringify({ passed, failed }, null, 2));
  process.exitCode = ok ? 0 : 1;
}

main().catch((err) => {
  console.error('edutec runner failed:', err);
  process.exitCode = 1;
});
