import { StringDecoder } from 'node:string_decoder';

/**
 * Превращает поток байтов в поток строк, не читая его целиком.
 * - строки отдаются сразу, как только встретился перевод строки;
 * - \r\n и \n — оба считаются концом строки;
 * - многобайтовый символ UTF-8, разрезанный между чанками, не ломается (StringDecoder);
 * - последняя строка без \n в конце тоже отдаётся.
 *
 * (Тот же результат даёт readline.createInterface({ input, crlfDelay: Infinity }) —
 *  здесь написано руками, чтобы было видно, что происходит внутри.)
 */
export async function* readLines(input: AsyncIterable<Buffer | string>): AsyncGenerator<string> {
  const decoder = new StringDecoder('utf8');
  let tail = '';

  for await (const chunk of input) {
    tail += typeof chunk === 'string' ? chunk : decoder.write(chunk);
    let newline: number;
    while ((newline = tail.indexOf('\n')) !== -1) {
      const line = tail.slice(0, newline);
      tail = tail.slice(newline + 1);
      yield line.endsWith('\r') ? line.slice(0, -1) : line;
    }
  }

  tail += decoder.end();
  if (tail !== '') yield tail.endsWith('\r') ? tail.slice(0, -1) : tail;
}
