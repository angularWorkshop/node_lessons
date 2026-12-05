import type { Db } from './db.ts';

/** Узел плана из EXPLAIN (FORMAT JSON): нам нужны тип узла, таблица, индекс и дочерние узлы. */
interface PlanNode {
  'Node Type': string;
  'Relation Name'?: string;
  'Index Name'?: string;
  Plans?: PlanNode[];
  [key: string]: unknown;
}

export interface PlanSummary {
  /** Типы узлов в порядке обхода дерева сверху вниз: ['Limit', 'Index Scan', …]. */
  nodeTypes: string[];
  /** Таблицы, которые читает план, без повторов. */
  relations: string[];
  /** Индексы, которые использует план, без повторов. */
  indexes: string[];
}

/**
 * TODO: получи план запроса — EXPLAIN (FORMAT JSON) <sql> с теми же параметрами — и сверни его в PlanSummary.
 * Результат — одна строка с колонкой 'QUERY PLAN': [{ Plan: PlanNode }].
 * Обходи дерево сверху вниз (узел, затем его Plans по порядку).
 * Запрос выполнять нельзя: никакого ANALYZE.
 */
export async function explain(db: Db, sql: string, params: unknown[] = []): Promise<PlanSummary> {
  const summary: PlanSummary = { nodeTypes: [], relations: [], indexes: [] };
  return summary;
}
