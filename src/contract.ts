/** Минимальные типы OpenAPI — ровно то, что нужно проверке. */
export interface OpenApiResponse {
  description?: string;
  content?: Record<string, { schema?: Record<string, unknown> }>;
}
export interface OpenApiOperation {
  summary?: string;
  tags?: string[];
  parameters?: unknown[];
  requestBody?: unknown;
  responses?: Record<string, OpenApiResponse>;
}
export interface OpenApiDoc {
  paths?: Record<string, Record<string, OpenApiOperation>>;
}

export const ERROR_REF = '#/components/schemas/Error';
const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

/**
 * Правила контракта API. Возвращает все нарушения разом, по строке на нарушение:
 * «METHOD /path: что не так». Пустой массив — контракт в порядке.
 *
 * TODO: для каждой операции (get, post, put, patch, delete) в spec.paths проверить по порядку:
 *   no summary · no tags · no success response · response NNN has no schema (2xx кроме 204)
 *   · response NNN must use Error schema (4xx/5xx) · no 400 response · no 404 response
 */
export function checkContract(spec: OpenApiDoc): string[] {
  void [spec, METHODS];
  return [];
}
