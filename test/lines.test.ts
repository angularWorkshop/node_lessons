import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough, Readable } from 'node:stream';
import { readLines } from '../src/lines.ts';

async function collect(input: AsyncIterable<Buffer | string>): Promise<string[]> {
  const lines: string[] = [];
  for await (const line of readLines(input)) lines.push(line);
  return lines;
}

/** Ждёт промис не дольше ms — чтобы «зависшая» реализация давала понятную ошибку, а не вечный тест. */
function within<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: NodeJS.Timeout;
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

describe('readLines', () => {
  it('режет поток на строки', async () => {
    assert.deepEqual(await collect(Readable.from(['a\nb\nc\n'])), ['a', 'b', 'c']);
  });

  it('склеивает строку, разрезанную между чанками', async () => {
    assert.deepEqual(await collect(Readable.from(['GET /ro', 'oms 200\nPOST /boo', 'kings 201\n'])), [
      'GET /rooms 200',
      'POST /bookings 201',
    ]);
  });

  it('отдаёт последнюю строку без перевода строки в конце', async () => {
    assert.deepEqual(await collect(Readable.from(['one\ntwo'])), ['one', 'two']);
  });

  it('понимает \\r\\n, в том числе разрезанный между чанками', async () => {
    assert.deepEqual(await collect(Readable.from(['a\r\nb\r', '\nc\r\n'])), ['a', 'b', 'c']);
  });

  it('сохраняет пустые строки в середине', async () => {
    assert.deepEqual(await collect(Readable.from(['a\n\nb\n'])), ['a', '', 'b']);
  });

  it('не ломает многобайтовый UTF-8 символ, разрезанный между чанками', async () => {
    const bytes = Buffer.from('Привет\nмир\n', 'utf8');
    // режем посреди буквы «и» (2 байта в UTF-8)
    const chunks = [bytes.subarray(0, 5), bytes.subarray(5)];
    assert.deepEqual(await collect(Readable.from(chunks)), ['Привет', 'мир']);
  });

  it('отдаёт строку сразу, не дожидаясь конца потока', async () => {
    const input = new PassThrough();
    const iterator = readLines(input)[Symbol.asyncIterator]();

    input.write('first\nsec');
    const first = await within(
      iterator.next(),
      1000,
      'первая строка не пришла, пока поток открыт — похоже, readLines читает всё целиком',
    );
    assert.deepEqual(first, { value: 'first', done: false });

    input.end('ond\n');
    assert.deepEqual(await iterator.next(), { value: 'second', done: false });
    assert.equal((await iterator.next()).done, true);
  });
});
