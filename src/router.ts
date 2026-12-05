import type { IncomingMessage, ServerResponse } from 'node:http';

export type Params = Record<string, string>;

export interface RouteContext {
  params: Params;
  query: URLSearchParams;
}

export type Handler = (req: IncomingMessage, res: ServerResponse, ctx: RouteContext) => void | Promise<void>;

export type MatchResult =
  | { status: 200; handler: Handler; params: Params }
  | { status: 400; message: string }
  | { status: 404 }
  | { status: 405; allow: string[] };

interface Route {
  method: string;
  segments: string[];
  handler: Handler;
  /** Сколько статических сегментов — чем больше, тем приоритетнее маршрут. */
  staticCount: number;
}

function splitPath(path: string): string[] {
  return path.split('/').filter((s) => s !== '');
}

/**
 * Ошибка, которую обработчик бросает намеренно: router.handle превратит её
 * в ответ { error: { code, message, details? } } с нужным статусом.
 */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export function sendJson(res: ServerResponse, status: number, data: unknown, headers: Record<string, string> = {}): void {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': String(Buffer.byteLength(body)),
    ...headers,
  });
  res.end(body);
}

export interface RouterOptions {
  /** Куда писать неожиданные ошибки обработчиков. По умолчанию console. */
  logger?: { error(...args: unknown[]): void };
}

export class Router {
  private routes: Route[] = [];
  private logger: { error(...args: unknown[]): void };

  constructor(options: RouterOptions = {}) {
    this.logger = options.logger ?? console;
  }

  on(method: string, pattern: string, handler: Handler): this {
    const segments = splitPath(pattern);
    this.routes.push({
      method: method.toUpperCase(),
      segments,
      handler,
      staticCount: segments.filter((s) => !s.startsWith(':')).length,
    });
    // Статические маршруты раньше параметрических: /rooms/stats должен победить /rooms/:id
    // независимо от порядка регистрации. sort стабильный — при равенстве сохраняется порядок.
    this.routes.sort((a, b) => b.staticCount - a.staticCount);
    return this;
  }

  get(pattern: string, handler: Handler): this {
    return this.on('GET', pattern, handler);
  }
  post(pattern: string, handler: Handler): this {
    return this.on('POST', pattern, handler);
  }
  put(pattern: string, handler: Handler): this {
    return this.on('PUT', pattern, handler);
  }
  patch(pattern: string, handler: Handler): this {
    return this.on('PATCH', pattern, handler);
  }
  delete(pattern: string, handler: Handler): this {
    return this.on('DELETE', pattern, handler);
  }

  /** Чистая функция поиска маршрута: удобно тестировать без HTTP. */
  match(method: string, path: string): MatchResult {
    const parts = splitPath(path);
    const allowed = new Set<string>();
    let found: { handler: Handler; params: Params } | undefined;

    for (const route of this.routes) {
      const params = matchSegments(route.segments, parts);
      if (params === null) continue;
      if (params instanceof Error) return { status: 400, message: params.message };
      allowed.add(route.method);
      if (!found && route.method === method.toUpperCase()) found = { handler: route.handler, params };
    }

    if (found) return { status: 200, ...found };
    if (allowed.size > 0) return { status: 405, allow: [...allowed].sort() };
    return { status: 404 };
  }

  async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const result = this.match(req.method ?? 'GET', url.pathname);

    switch (result.status) {
      case 404:
        return sendJson(res, 404, { error: { code: 'NOT_FOUND', message: `Route ${req.method} ${url.pathname} not found` } });
      case 405:
        return sendJson(
          res,
          405,
          { error: { code: 'METHOD_NOT_ALLOWED', message: `Method ${req.method} not allowed` } },
          { allow: result.allow.join(', ') },
        );
      case 400:
        return sendJson(res, 400, { error: { code: 'BAD_REQUEST', message: result.message } });
    }

    try {
      await result.handler(req, res, { params: result.params, query: url.searchParams });
    } catch (err) {
      if (err instanceof HttpError && !res.headersSent) {
        // Ожидаемая ошибка (валидация, 404, 409…) — отдаём клиенту как есть, в лог не шумим.
        const error: Record<string, unknown> = { code: err.code, message: err.message };
        if (err.details !== undefined) error.details = err.details;
        return sendJson(res, err.status, { error });
      }
      this.logger.error(err);
      if (!res.headersSent) {
        sendJson(res, 500, { error: { code: 'INTERNAL', message: 'Internal Server Error' } });
      } else {
        res.destroy();
      }
    }
  }
}

/** null — не подходит; Error — подходит, но параметр закодирован с ошибкой; иначе — параметры. */
function matchSegments(pattern: string[], parts: string[]): Params | Error | null {
  if (pattern.length !== parts.length) return null;
  const params: Params = {};
  for (let i = 0; i < pattern.length; i++) {
    const p = pattern[i]!;
    const part = parts[i]!;
    if (p.startsWith(':')) {
      try {
        params[p.slice(1)] = decodeURIComponent(part);
      } catch {
        return new Error(`Malformed URL parameter ${p.slice(1)}`);
      }
    } else if (p !== part) {
      return null;
    }
  }
  return params;
}
