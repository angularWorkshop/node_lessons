export interface TtlCacheOptions {
  /** Сколько живёт запись, мс. */
  ttlMs: number;
  /** Сколько записей максимум: память процесса не резиновая. */
  maxEntries: number;
  /** Часы: в тестах — управляемые. */
  now?: () => number;
}

/**
 * Кэш в памяти процесса с TTL и ограничением размера.
 * TODO: Map<string, { value, expiresAt }>; get — undefined для отсутствующей и протухшей записи
 * (протухшую удалить); set — при переполнении вытеснить самую старую запись.
 */
export class TtlCache<V> {
  constructor(private readonly options: TtlCacheOptions) {}

  get(key: string): V | undefined {
    void [key, this.options];
    return undefined;
  }

  set(key: string, value: V): void {
    void [key, value];
  }

  delete(key: string): boolean {
    void key;
    return false;
  }

  clear(): void {}

  get size(): number {
    return 0;
  }
}
