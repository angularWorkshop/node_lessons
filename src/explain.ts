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
 * План запроса без выполнения: EXPLAIN (без ANALYZE) только планирует.
 * FORMAT JSON — чтобы разбирать дерево, а не текст.
 */
export async function explain(db: Db, sql: string, params: unknown[] = []): Promise<PlanSummary> {
  const { rows } = await db.query<{ 'QUERY PLAN': Array<{ Plan: PlanNode }> }>(`EXPLAIN (FORMAT JSON) ${sql}`, params);
  const summary: PlanSummary = { nodeTypes: [], relations: [], indexes: [] };

  const walk = (node: PlanNode): void => {
    summary.nodeTypes.push(node['Node Type']);
    const relation = node['Relation Name'];
    if (relation && !summary.relations.includes(relation)) summary.relations.push(relation);
    const index = node['Index Name'];
    if (index && !summary.indexes.includes(index)) summary.indexes.push(index);
    for (const child of node.Plans ?? []) walk(child);
  };
  walk(rows[0]['QUERY PLAN'][0].Plan);
  return summary;
}
