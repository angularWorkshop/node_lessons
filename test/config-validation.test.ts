import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ConfigError, loadConfig } from '../src/config.ts';

function issuesOf(env: Record<string, string | undefined>): string[] {
  try {
    loadConfig(env);
  } catch (err) {
    assert.ok(err instanceof ConfigError, `ожидалась ConfigError, получено ${String(err)}`);
    return err.issues;
  }
  assert.fail('ожидалась ConfigError, но конфиг загрузился');
}

describe('loadConfig: ошибки', () => {
  for (const bad of ['abc', '0', '70000', '3.5', '-1', '80 80']) {
    it(`PORT="${bad}" — ошибка с именем переменной`, () => {
      const issues = issuesOf({ PORT: bad });
      assert.ok(issues.some((i) => i.includes('PORT')), `issues: ${JSON.stringify(issues)}`);
    });
  }

  it('неизвестный LOG_LEVEL — ошибка', () => {
    assert.ok(issuesOf({ LOG_LEVEL: 'verbose' }).some((i) => i.includes('LOG_LEVEL')));
  });

  it('неизвестный NODE_ENV — ошибка', () => {
    assert.ok(issuesOf({ NODE_ENV: 'prod' }).some((i) => i.includes('NODE_ENV')));
  });

  it('в production без DATABASE_URL — ошибка', () => {
    assert.ok(issuesOf({ NODE_ENV: 'production' }).some((i) => i.includes('DATABASE_URL')));
  });

  it('собирает все проблемы сразу, а не только первую', () => {
    const issues = issuesOf({ PORT: 'abc', LOG_LEVEL: 'loud', NODE_ENV: 'production' });
    assert.equal(issues.length, 3, `issues: ${JSON.stringify(issues)}`);
  });

  it('ConfigError перечисляет проблемы в message', () => {
    assert.throws(() => loadConfig({ PORT: 'abc' }), (err: unknown) => {
      assert.ok(err instanceof ConfigError);
      assert.equal(err.name, 'ConfigError');
      assert.match(err.message, /PORT/);
      return true;
    });
  });
});
