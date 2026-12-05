/**
 * Грейдер упражнения: проверяет ТВОИ тесты из spec/rooms.spec.ts.
 * 1. На настоящем коде твой spec должен быть зелёным и содержать не меньше MIN_TESTS тестов.
 * 2. На каждом «мутанте» (копия модуля из src/ с подложенной ошибкой, test/mutants/*.ts)
 *    твой spec должен упасть — значит, он эту ошибку ловит.
 * Подмена делается хуком загрузчика (test/support/swap-hooks.mjs), src/ и spec/ не меняются.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SPEC = 'spec/rooms.spec.ts';
const MIN_TESTS = 6;

interface SpecRun {
  code: number | null;
  pass: number;
  fail: number;
  output: string;
}

function runSpec(swap?: { module: string; mutant: string }): Promise<SpecRun> {
  // Чистое окружение для дочернего процесса: NODE_TEST_CONTEXT заставил бы его отчитываться
  // родительскому раннеру вместо обычного TAP-вывода.
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  delete env.EDUTEC_SWAP;
  if (swap) {
    const from = pathToFileURL(fileURLToPath(new URL(`../${swap.module}`, import.meta.url))).href;
    const to = pathToFileURL(fileURLToPath(new URL(`./mutants/${swap.mutant}`, import.meta.url))).href;
    env.EDUTEC_SWAP = `${from}=${to}`;
  }
  const args = ['--import', 'tsx', '--import', './test/support/swap.mjs', '--test-reporter=tap', SPEC];
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('error', reject);
    child.on('close', (code) => {
      const num = (name: string) => Number(new RegExp(`^# ${name} (\\d+)`, 'm').exec(output)?.[1] ?? 0);
      resolve({ code, pass: num('pass'), fail: num('fail'), output });
    });
  });
}

const MUTANTS = [
  { module: 'src/routes/rooms.ts', mutant: 'no-location.ts', title: 'POST /rooms без заголовка Location' },
  { module: 'src/routes/rooms.ts', mutant: 'patch-no-schema.ts', title: 'PATCH без проверки тела (capacity: -5 проходит)' },
  { module: 'src/rooms-service.ts', mutant: 'delete-noop.ts', title: 'DELETE отвечает 204, но не удаляет' },
  { module: 'src/rooms-service.ts', mutant: 'get-missing.ts', title: 'GET несуществующей комнаты без 404' },
  { module: 'src/rooms-service.ts', mutant: 'no-conflict.ts', title: 'POST разрешает занятое имя' },
];

// Все прогоны стартуют сразу и идут параллельно; тесты ниже только ждут свой результат.
const real = runSpec();
const mutated = MUTANTS.map((m) => runSpec(m));

describe('твои тесты (spec/rooms.spec.ts)', () => {
  it(`на настоящем коде: не меньше ${MIN_TESTS} тестов, все зелёные`, async () => {
    const r = await real;
    assert.ok(r.pass + r.fail >= MIN_TESTS, `тестов: ${r.pass + r.fail}, нужно не меньше ${MIN_TESTS}`);
    assert.equal(r.fail, 0, `на настоящем коде упало ${r.fail}:\n${r.output.slice(-3000)}`);
    assert.equal(r.code, 0);
  });

  for (const [i, m] of MUTANTS.entries()) {
    it(`ловят мутанта: ${m.title}`, async () => {
      const r = await mutated[i]!;
      assert.ok(r.pass + r.fail > 0, `spec не запустился:\n${r.output.slice(-2000)}`);
      assert.ok(r.fail > 0, `с этой ошибкой в коде все твои тесты зелёные — добавь проверку (${m.mutant})`);
    });
  }
});
