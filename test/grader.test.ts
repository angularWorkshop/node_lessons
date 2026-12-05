import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { runSpec, specSource, type SpecRun } from './grade.ts';

const SPEC = 'spec/bookings.service.spec.ts';
const TARGET = 'src/bookings/bookings.service.ts';
const MUTANTS: [string, string][] = [
  ['no-end-check', 'бронь, у которой конец равен началу'],
  ['allows-past', 'бронь в прошлом (часы не используются)'],
  ['no-overlap-check', 'пересечение с существующей бронью'],
  ['anyone-cancels', 'отмена чужой брони не-админом'],
  ['wrong-owner', 'владелец брони — не текущий пользователь'],
];
const tail = (out: string) => out.split('\n').slice(-25).join('\n');

// Все прогоны spec стартуют сразу и идут параллельно; каждый тест ниже ждёт свой результат.
const runs = new Map<string, Promise<SpecRun>>();
before(() => {
  runs.set('original', runSpec(SPEC));
  for (const [name] of MUTANTS) runs.set(name, runSpec(SPEC, { [TARGET]: `test/mutants/${name}.ts` }));
});

describe('твой spec на настоящем коде', () => {
  it('использует Test.createTestingModule и подменяет BOOKINGS_REPOSITORY и CLOCK', () => {
    const src = specSource(SPEC);
    assert.match(src, /Test\.createTestingModule/);
    assert.match(src, /BOOKINGS_REPOSITORY/);
    assert.match(src, /CLOCK/);
  });

  it('в spec не меньше 6 тестов, и все проходят', async () => {
    const run = await runs.get('original')!;
    assert.equal(run.code, 0, tail(run.output));
    assert.ok(run.pass >= 6, `тестов прошло: ${run.pass}, нужно хотя бы 6`);
  });
});

describe('твой spec ловит ошибки (мутанты)', () => {
  for (const [name, what] of MUTANTS) {
    it(`ловит: ${what}`, async () => {
      const run = await runs.get(name)!;
      assert.notEqual(run.code, 0, `на мутанте ${name} все твои тесты прошли — эту ошибку они не ловят`);
    });
  }
});
