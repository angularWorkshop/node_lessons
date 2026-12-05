import type { Db } from '../src/db.ts';

export interface QueryCall {
  sql: string;
  params: unknown[];
}

/**
 * Подслушивает db.query: запоминает текст SQL и параметры каждого вызова.
 * stop() возвращает исходный метод.
 */
export function recordQueries(db: Db): { calls: QueryCall[]; stop: () => void } {
  const calls: QueryCall[] = [];
  const original = db.query.bind(db);
  db.query = ((sql: string, params?: unknown[], options?: Parameters<Db['query']>[2]) => {
    calls.push({ sql, params: params ?? [] });
    return original(sql, params, options);
  }) as Db['query'];
  return { calls, stop: () => void delete (db as { query?: unknown }).query };
}
