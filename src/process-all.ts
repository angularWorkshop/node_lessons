export interface ProcessAllResult<T, R> {
  ok: R[];
  failed: Array<{ item: T; error: unknown }>;
}

/**
 * Обрабатывает все элементы параллельно и дожидается КАЖДОГО.
 * Ошибка одного элемента не роняет остальные и не теряется: она попадает в failed.
 * Порядок в ok и failed — как в исходном массиве.
 */
export async function processAll<T, R>(
  items: T[],
  worker: (item: T) => Promise<R>,
): Promise<ProcessAllResult<T, R>> {
  const settled = await Promise.allSettled(items.map((item) => worker(item)));
  const result: ProcessAllResult<T, R> = { ok: [], failed: [] };
  settled.forEach((s, i) => {
    if (s.status === 'fulfilled') result.ok.push(s.value);
    else result.failed.push({ item: items[i]!, error: s.reason });
  });
  return result;
}
