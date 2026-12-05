/**
 * Таблица маршрутов приложения. Её будет заполнять хук onRoute: Fastify вызывает его
 * на каждый зарегистрированный маршрут (включая автоматические HEAD для GET).
 * Нужна, чтобы отличить «такого пути нет» (404) от «путь есть, метод не тот» (405).
 */
export class RouteTable {
  // TODO: храни пары { method, pattern }; pattern — RegExp из шаблона пути (см. toRegExp ниже).

  add(method: string, url: string): void {
    // TODO
    void method;
    void url;
  }

  /** Методы, для которых есть маршрут с таким путём, — по алфавиту и без повторов. */
  allowedMethods(path: string): string[] {
    // TODO
    void path;
    return [];
  }
}

/**
 * TODO: '/rooms/:id' → /^\/rooms\/[^/]+\/?$/.
 * Сегмент ':param' → '[^/]+', остальные сегменты — как есть (экранируй спецсимволы RegExp).
 * Завершающий слэш делай необязательным — так же, как с ignoreTrailingSlash.
 */
export function toRegExp(url: string): RegExp {
  return new RegExp(`^${url}$`);
}
