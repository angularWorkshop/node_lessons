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
  pattern: string;
  handler: Handler;
}

/** Готовый помощник: отправить JSON с правильными заголовками. */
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

/**
 * Мини-роутер. Сейчас умеет только точное совпадение строки пути — этого мало.
 * Условие целиком — в README.md. Коротко, что нужно:
 *
 * match(method, path):
 *  - шаблоны с параметрами: '/rooms/:roomId/bookings/:bookingId' → params { roomId, bookingId };
 *  - число сегментов должно совпадать; завершающий слэш игнорируется ('/rooms/' = '/rooms');
 *  - параметры декодируются (decodeURIComponent); битая кодировка → { status: 400, message };
 *  - статический сегмент важнее параметра: '/rooms/stats' побеждает '/rooms/:id' при любом порядке регистрации;
 *  - метод сравнивается без учёта регистра;
 *  - путь подошёл, метод нет → { status: 405, allow: [...] } — методы без повторов, по алфавиту;
 *  - ничего не подошло → { status: 404 }.
 *
 * handle(req, res):
 *  - 404 / 405 / 400 → JSON { error: { code, message } } с кодами NOT_FOUND / METHOD_NOT_ALLOWED / BAD_REQUEST;
 *    для 405 — заголовок Allow: 'DELETE, GET' (через запятую с пробелом);
 *  - обработчику передаётся { params, query } (query — URLSearchParams);
 *  - исключение или отклонённый промис в обработчике → 500 { error: { code: 'INTERNAL', message: 'Internal Server Error' } },
 *    подробности — только в logger.error, не клиенту.
 */
export class Router {
  private routes: Route[] = [];
  private logger: { error(...args: unknown[]): void };

  constructor(options: RouterOptions = {}) {
    this.logger = options.logger ?? console;
  }

  on(method: string, pattern: string, handler: Handler): this {
    this.routes.push({ method, pattern, handler });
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

  match(method: string, path: string): MatchResult {
    // TODO: параметры, слэш, приоритет статики, 405, 400 (см. комментарий к классу)
    const route = this.routes.find((r) => r.method === method && r.pattern === path);
    if (route) return { status: 200, handler: route.handler, params: {} };
    return { status: 404 };
  }

  async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const result = this.match(req.method ?? 'GET', url.pathname);

    if (result.status !== 200) {
      // TODO: разные ответы для 404 / 405 / 400
      return sendJson(res, 404, { error: { code: 'NOT_FOUND', message: `Route ${req.method} ${url.pathname} not found` } });
    }

    // TODO: ошибки обработчика должны превращаться в 500, а не ронять запрос
    void this.logger;
    await result.handler(req, res, { params: result.params, query: url.searchParams });
  }
}
