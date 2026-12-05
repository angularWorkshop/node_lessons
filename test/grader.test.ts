import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { runSpec, specSource, type SpecRun } from './grade.ts';

const SPEC = 'spec/bookings.e2e-spec.ts';
const CONTROLLER = 'src/bookings/bookings.controller.ts';
const SERVICE = 'src/bookings/bookings.service.ts';
const MUTANTS: [string, string, string][] = [
  [CONTROLLER, 'create-200', 'POST /bookings отвечает 200 вместо 201'],
  [CONTROLLER, 'public-create', 'POST /bookings доступен без токена'],
  [CONTROLLER, 'empty-title', 'пустой title проходит валидацию'],
  [SERVICE, 'anyone-cancels', 'чужую бронь отменяет не-админ'],
  [SERVICE, 'mine-shows-all', '/bookings/mine показывает чужие брони'],
];
const tail = (out: string) => out.split('\n').slice(-25).join('\n');

// Все прогоны spec стартуют сразу и идут параллельно; каждый тест ниже ждёт свой результат.
const runs = new Map<string, Promise<SpecRun>>();
before(() => {
  runs.set('original', runSpec(SPEC));
  for (const [target, name] of MUTANTS) runs.set(name, runSpec(SPEC, { [target]: `test/mutants/${name}.ts` }));
});

describe('твой e2e-spec на настоящем приложении', () => {
  it('поднимает приложение через createTestApp и ходит в него app.inject()', () => {
    const src = specSource(SPEC);
    assert.match(src, /createTestApp\(/);
    assert.match(src, /\.inject\(/);
  });

  it('в spec не меньше 6 тестов, и все проходят', async () => {
    const run = await runs.get('original')!;
    assert.equal(run.code, 0, tail(run.output));
    assert.ok(run.pass >= 6, `тестов прошло: ${run.pass}, нужно хотя бы 6`);
  });
});

describe('твой e2e-spec ловит ошибки (мутанты)', () => {
  for (const [, name, what] of MUTANTS) {
    it(`ловит: ${what}`, async () => {
      const run = await runs.get(name)!;
      assert.notEqual(run.code, 0, `на мутанте ${name} все твои тесты прошли — эту ошибку они не ловят`);
    });
  }
});
