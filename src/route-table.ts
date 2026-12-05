/**
 * Таблица маршрутов приложения. Её заполняет хук onRoute: Fastify вызывает его
 * на каждый зарегистрированный маршрут (включая автоматические HEAD для GET).
 * Нужна, чтобы отличить «такого пути нет» (404) от «путь есть, метод не тот» (405).
 */
export class RouteTable {
  private routes: Array<{ method: string; pattern: RegExp }> = [];

  add(method: string, url: string): void {
    this.routes.push({ method: method.toUpperCase(), pattern: toRegExp(url) });
  }

  /** Методы, для которых есть маршрут с таким путём, — по алфавиту и без повторов. */
  allowedMethods(path: string): string[] {
    const methods = new Set<string>();
    for (const route of this.routes) if (route.pattern.test(path)) methods.add(route.method);
    return [...methods].sort();
  }
}

/** '/rooms/:id' → /^\/rooms\/[^/]+\/?$/ — завершающий слэш необязателен, как с ignoreTrailingSlash. */
export function toRegExp(url: string): RegExp {
  const trimmed = url.length > 1 ? url.replace(/\/+$/, '') : url;
  const source = trimmed
    .split('/')
    .map((segment) => (segment.startsWith(':') ? '[^/]+' : segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
    .join('/');
  return new RegExp(`^${source}/?$`);
}
