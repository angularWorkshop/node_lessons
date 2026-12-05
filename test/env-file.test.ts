import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseEnv } from '../src/env-file.ts';

describe('parseEnv', () => {
  it('разбирает простые пары KEY=VALUE', () => {
    assert.deepEqual(parseEnv('PORT=3000\nHOST=localhost'), { PORT: '3000', HOST: 'localhost' });
  });

  it('пропускает пустые строки и комментарии, понимает CRLF', () => {
    const text = '# конфиг\r\n\r\nPORT=3000\r\n   # отступ перед комментарием\r\nHOST=localhost\r\n';
    assert.deepEqual(parseEnv(text), { PORT: '3000', HOST: 'localhost' });
  });

  it('игнорирует пробелы вокруг ключа и = и префикс export', () => {
    assert.deepEqual(parseEnv('  PORT = 3000  \nexport LOG_LEVEL=debug'), { PORT: '3000', LOG_LEVEL: 'debug' });
  });

  it('делит строку по первому =, остальные остаются в значении', () => {
    assert.deepEqual(parseEnv('DATABASE_URL=postgres://u:p@host/db?sslmode=require&a=b'), {
      DATABASE_URL: 'postgres://u:p@host/db?sslmode=require&a=b',
    });
  });

  it('пустое значение — пустая строка', () => {
    assert.deepEqual(parseEnv('DATABASE_URL=\nEMPTY='), { DATABASE_URL: '', EMPTY: '' });
  });

  it('отрезает комментарий в конце строки у значения без кавычек', () => {
    assert.deepEqual(parseEnv('PORT=3000 # основной порт\nCOLOR=#ff0000'), { PORT: '3000', COLOR: '#ff0000' });
  });

  it('двойные кавычки: сохраняют пробелы и # и понимают \\n', () => {
    assert.deepEqual(parseEnv('GREETING="  Привет, # мир  "\nMULTI="a\\nb"'), {
      GREETING: '  Привет, # мир  ',
      MULTI: 'a\nb',
    });
  });

  it('одинарные кавычки: значение берётся буквально', () => {
    assert.deepEqual(parseEnv("RAW='a\\nb # c'"), { RAW: 'a\\nb # c' });
  });

  it('повторный ключ перезаписывает предыдущий', () => {
    assert.deepEqual(parseEnv('A=1\nA=2'), { A: '2' });
  });

  it('строка без = — ошибка с номером строки', () => {
    assert.throws(() => parseEnv('A=1\nОШИБКА\nB=2'), /line 2/);
  });

  it('недопустимый ключ — ошибка', () => {
    assert.throws(() => parseEnv('1PORT=3000'), /line 1/);
    assert.throws(() => parseEnv('MY-KEY=1'), /line 1/);
  });
});
