/**
 * Проверка ТВОИХ тестов: spec-файл запускается отдельным процессом — сначала на настоящем
 * коде (всё должно пройти), потом на «мутантах» — копиях кода с подложенной ошибкой
 * (test/mutants/*.ts). Хороший тест падает на мутанте: значит, он эту ошибку ловит.
 * Подмена модуля — через EDUTEC_SWAP (см. .edutec/ts-hooks.mjs). Файл не меняй.
 */
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));

export interface SpecRun {
  code: number | null;
  pass: number;
  fail: number;
  output: string;
}

export function runSpec(spec: string, swap: Record<string, string> = {}): Promise<SpecRun> {
  return new Promise((resolve) => {
    const child = spawn(
      process.execPath,
      ['--import', './.edutec/ts-loader.mjs', '--test', '--test-reporter=tap', spec],
      { cwd: ROOT, env: { ...process.env, EDUTEC_SWAP: JSON.stringify(swap), NODE_TEST_CONTEXT: undefined } },
    );
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('close', (code) => {
      const count = (name: string) => Number(output.match(new RegExp(`^# ${name} (\\d+)`, 'm'))?.[1] ?? 0);
      resolve({ code, pass: count('pass'), fail: count('fail'), output });
    });
  });
}

export function specSource(spec: string): string {
  const file = join(ROOT, spec);
  return existsSync(file) ? readFileSync(file, 'utf8') : '';
}
