export interface ProcessAllResult<T, R> {
  ok: R[];
  failed: Array<{ item: T; error: unknown }>;
}

/**
 * Обрабатывает все элементы параллельно и дожидается КАЖДОГО.
 * Ошибка одного элемента не роняет остальные и не теряется: она попадает в failed.
 * Порядок в ok и failed — как в исходном массиве.
 *
 * TODO: forEach не ждёт async-колбэки — функция возвращается сразу, а ошибки воркера
 * превращаются в unhandledRejection. Перепишите (подсказка: Promise.allSettled).
 */
export async function processAll<T, R>(
  items: T[],
  worker: (item: T) => Promise<R>,
): Promise<ProcessAllResult<T, R>> {
  const result: ProcessAllResult<T, R> = { ok: [], failed: [] };
  items.forEach(async (item) => {
    result.ok.push(await worker(item));
  });
  return result;
}
