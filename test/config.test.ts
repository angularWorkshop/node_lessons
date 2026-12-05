import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ConfigError, loadConfig } from '../src/config.ts';

const SECRET = 'x'.repeat(40);

/** Ожидаем ConfigError и возвращаем список проблем. */
function problemsOf(env: Record<string, string>): string[] {
  try {
    loadConfig(env);
  } catch (err) {
    assert.ok(err instanceof ConfigError, `ожидали ConfigError, получили ${String(err)}`);
    return err.problems;
  }
  assert.fail(`loadConfig(${JSON.stringify(env)}) должен был бросить ConfigError`);
}

const mentions = (problems: string[], name: string) => problems.some((p) => p.startsWith(name));

describe('loadConfig: значения и типы', () => {
  it('пустое окружение — значения по умолчанию из схемы', () => {
    assert.deepEqual(
      { ...loadConfig({}) },
      { NODE_ENV: 'development', HOST: '0.0.0.0', PORT: 3000, LOG_LEVEL: 'info', TRUST_PROXY: false },
    );
  });

  it('строки из env приводятся к типам схемы', () => {
    const config = loadConfig({ PORT: '8080', TRUST_PROXY: 'true', LOG_LEVEL: 'debug', DATABASE_DIR: './data' });
    assert.equal(config.PORT, 8080);
    assert.equal(config.TRUST_PROXY, true);
    assert.equal(config.LOG_LEVEL, 'debug');
    assert.equal(config.DATABASE_DIR, './data');
  });

  it('пустая строка считается незаданной переменной', () => {
    assert.equal(loadConfig({ PORT: '', LOG_LEVEL: '' }).PORT, 3000);
  });

  it('посторонние переменные окружения не попадают в конфиг', () => {
    const config = loadConfig({ PATH: '/usr/bin', HOME: '/home/me', npm_config_cache: '/tmp' }) as Record<string, unknown>;
    assert.equal('PATH' in config, false);
    assert.equal('HOME' in config, false);
    assert.equal('npm_config_cache' in config, false);
  });

  it('результат заморожен', () => {
    const config = loadConfig({});
    assert.ok(Object.isFrozen(config));
    assert.throws(() => {
      (config as { PORT: number }).PORT = 1;
    }, TypeError);
  });
});

describe('loadConfig: fail fast', () => {
  it('PORT не число — ConfigError с именем переменной', () => {
    assert.ok(mentions(problemsOf({ PORT: 'abc' }), 'PORT'));
  });

  it('PORT вне диапазона 1..65535 — ошибка', () => {
    assert.ok(mentions(problemsOf({ PORT: '70000' }), 'PORT'));
    assert.ok(mentions(problemsOf({ PORT: '0' }), 'PORT'));
  });

  it('LOG_LEVEL не из списка — ошибка', () => {
    assert.ok(mentions(problemsOf({ LOG_LEVEL: 'verbose' }), 'LOG_LEVEL'));
  });

  it('все проблемы сообщаются разом, по одной на переменную', () => {
    const problems = problemsOf({ PORT: 'abc', LOG_LEVEL: 'verbose', TRUST_PROXY: 'maybe' });
    assert.equal(problems.length, 3, problems.join('\n'));
    for (const name of ['PORT', 'LOG_LEVEL', 'TRUST_PROXY']) assert.ok(mentions(problems, name), name);
  });

  it('в production JWT_SECRET обязателен', () => {
    assert.ok(mentions(problemsOf({ NODE_ENV: 'production' }), 'JWT_SECRET'));
    const config = loadConfig({ NODE_ENV: 'production', JWT_SECRET: SECRET });
    assert.equal(config.NODE_ENV, 'production');
    assert.equal(config.JWT_SECRET, SECRET);
  });

  it('короткий секрет — ошибка, но значение секрета не попадает в сообщение', () => {
    const leaked = 'hunter2-super-secret';
    try {
      loadConfig({ JWT_SECRET: leaked });
      assert.fail('ожидали ConfigError');
    } catch (err) {
      assert.ok(err instanceof ConfigError);
      assert.ok(mentions(err.problems, 'JWT_SECRET'));
      assert.equal(err.message.includes(leaked), false, err.message);
      assert.equal(err.problems.join('\n').includes(leaked), false);
    }
  });
});
