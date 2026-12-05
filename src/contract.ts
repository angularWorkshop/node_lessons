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

const schemaOf = (response: OpenApiResponse | undefined) => response?.content?.['application/json']?.schema;

/**
 * Правила контракта API. Возвращает все нарушения разом, по строке на нарушение:
 * «METHOD /path: что не так». Пустой массив — контракт в порядке.
 */
export function checkContract(spec: OpenApiDoc): string[] {
  const problems: string[] = [];

  for (const [path, item] of Object.entries(spec.paths ?? {})) {
    for (const method of METHODS) {
      const operation = item[method];
      if (!operation) continue;
      const where = `${method.toUpperCase()} ${path}`;
      const responses = operation.responses ?? {};
      const codes = Object.keys(responses);

      if (!operation.summary) problems.push(`${where}: no summary`);
      if (!operation.tags?.length) problems.push(`${where}: no tags`);

      const success = codes.filter((code) => /^2\d\d$/.test(code));
      if (!success.length) problems.push(`${where}: no success response`);
      for (const code of success) {
        if (code !== '204' && !schemaOf(responses[code])) problems.push(`${where}: response ${code} has no schema`);
      }

      for (const code of codes.filter((c) => /^[45]\d\d$/.test(c))) {
        if (schemaOf(responses[code])?.$ref !== ERROR_REF) problems.push(`${where}: response ${code} must use Error schema`);
      }

      // Есть что валидировать — может быть 400. Есть id в пути — может не найтись.
      if ((operation.parameters?.length || operation.requestBody) && !responses['400']) {
        problems.push(`${where}: no 400 response`);
      }
      if (path.includes('{') && !responses['404']) problems.push(`${where}: no 404 response`);
    }
  }
  return problems;
}
