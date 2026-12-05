import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../src/config.ts';

describe('loadConfig: значения по умолчанию', () => {
  it('пустое окружение даёт рабочий dev-конфиг', () => {
    assert.deepEqual({ ...loadConfig({}) }, {
      nodeEnv: 'development',
      port: 3000,
      host: '0.0.0.0',
      logLevel: 'info',
      databaseUrl: undefined,
      corsOrigins: [],
    });
  });

  it('читает только переданный env, а не process.env', () => {
    const saved = process.env.PORT;
    process.env.PORT = '1234';
    try {
      assert.equal(loadConfig({}).port, 3000);
    } finally {
      if (saved === undefined) delete process.env.PORT;
      else process.env.PORT = saved;
    }
  });

  it('пустые строки считаются «не задано»', () => {
    const config = loadConfig({ PORT: '', LOG_LEVEL: '', HOST: '', DATABASE_URL: '' });
    assert.equal(config.port, 3000);
    assert.equal(config.logLevel, 'info');
    assert.equal(config.host, '0.0.0.0');
    assert.equal(config.databaseUrl, undefined);
  });
});

describe('loadConfig: преобразование типов', () => {
  it('PORT превращается в число', () => {
    const config = loadConfig({ PORT: '8080' });
    assert.equal(config.port, 8080);
    assert.equal(typeof config.port, 'number');
  });

  it('CORS_ORIGINS — список через запятую без пробелов и пустых элементов', () => {
    const config = loadConfig({ CORS_ORIGINS: ' http://a.test , https://b.test,, ' });
    assert.deepEqual(config.corsOrigins, ['http://a.test', 'https://b.test']);
  });

  it('принимает все допустимые NODE_ENV и LOG_LEVEL', () => {
    assert.equal(loadConfig({ NODE_ENV: 'test' }).nodeEnv, 'test');
    assert.equal(loadConfig({ NODE_ENV: 'production', DATABASE_URL: 'postgres://x' }).nodeEnv, 'production');
    assert.equal(loadConfig({ LOG_LEVEL: 'warn' }).logLevel, 'warn');
  });

  it('конфиг заморожен', () => {
    assert.ok(Object.isFrozen(loadConfig({})));
  });
});

