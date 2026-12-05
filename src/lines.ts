/**
 * Превращает поток байтов в поток строк.
 *
 * TODO: эта версия копит ВЕСЬ поток в памяти и только потом режет его на строки.
 * На файле в 10 ГБ процесс упадёт, а первую строку мы получим только в самом конце.
 * Перепишите так, чтобы:
 * - строка отдавалась (yield) сразу, как только встретился перевод строки;
 * - \r\n и \n оба считались концом строки;
 * - многобайтовый символ UTF-8, разрезанный между чанками, не ломался
 *   (подсказка: StringDecoder из 'node:string_decoder');
 * - последняя строка без \n в конце тоже отдавалась.
 */
export async function* readLines(input: AsyncIterable<Buffer | string>): AsyncGenerator<string> {
  let all = '';
  for await (const chunk of input) {
    all += chunk.toString();
  }
  for (const line of all.split('\n')) {
    yield line;
  }
}
